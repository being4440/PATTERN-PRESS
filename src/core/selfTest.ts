import {
  PRESET_PALETTES,
  applyColourMapToSvgInnerContent,
  buildLuminanceRankedColourMap,
  copyTextWithFallback,
  createCustomPalette,
  duplicateCustomPalette,
  formatPaletteCopyAll,
  loadCustomPalettes,
  normalizeHexInput,
  saveCustomPalettes,
  validatePaletteDraft,
} from './colourEditor';
import {
  buildPatternExportFilename,
  exportLayoutToPDF,
  exportLayoutToSVG,
} from './exporter';
import {
  MAX_TOTAL_PLACEMENTS,
  buildLayout,
  buildLayoutSVG,
  isSectionGridUsable,
  resolveSectionGrid,
} from './layoutEngine';
import {
  analyzeTileMotifsSync,
  fixTileMotifsSync,
  validateSeamless3x3,
} from './motifGuard';
import { parseAndSanitizeSVG, wrapRasterAsTileSource } from './parser';
import { extractTileSource } from './tileExtractor';
import {
  PaperOrientation,
  PaperPresetId,
  RepeatMode,
  SelfTestCase,
  SelfTestResult,
  TileOriginMode,
  TilePlacement,
  TileSource,
} from './types';
import {
  PAPER_SIZE_REGISTRY,
  addCropMarksToSvg,
  buildMultiUpA4SVG,
  computeMultiUpA4Plan,
  computeSafePngExportPlan,
  formatSize,
  mmToPt,
  mmToPx,
  resolvePage,
  validateCustomDimensionInput,
} from '../lib/paperSizes';
import { createDefaultConfig, usePatternStore } from '../store/usePatternStore';

const BASELINE_PR_A4_LEN = 6924;
const BASELINE_PR_A4_SHA256 =
  '7dc7bfd84e23b5b4452a329cd2307c3408d635ac58adbe680c0614acf62443fa';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function pointInPlacement(
  px: number,
  py: number,
  p: Pick<TilePlacement, 'xMm' | 'yMm' | 'widthMm' | 'heightMm' | 'rotationDeg'>,
): boolean {
  const cx = p.xMm + p.widthMm / 2;
  const cy = p.yMm + p.heightMm / 2;
  const dx = px - cx;
  const dy = py - cy;
  const rad = (-p.rotationDeg * Math.PI) / 180;
  const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
  return (
    Math.abs(lx) <= p.widthMm / 2 + 1e-3 &&
    Math.abs(ly) <= p.heightMm / 2 + 1e-3
  );
}

function allPointsCovered(
  pts: Array<[number, number]>,
  placements: Array<Pick<TilePlacement, 'xMm' | 'yMm' | 'widthMm' | 'heightMm' | 'rotationDeg'>>,
): boolean {
  return pts.every(([x, y]) => placements.some((p) => pointInPlacement(x, y, p)));
}

function makeLiteralSquareSource(): TileSource {
  return {
    filename: 'test-square.svg',
    kind: 'svg',
    width: 100,
    height: 100,
    aspect: 1,
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    innerMarkup: '<circle cx="50" cy="50" r="40" fill="#8771BC"/>',
    svgMarkup:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#8771BC"/></svg>',
    fileSizeBytes: 120,
  };
}

function makeTestSquareSource(): TileSource {
  return parseAndSanitizeSVG(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#8771BC"/></svg>',
    'test-square.svg',
    120,
  );
}

function makeTestWideSource(): TileSource {
  return parseAndSanitizeSVG(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="0" y="0" width="200" height="100" fill="#C87992"/></svg>',
    'test-wide.svg',
    120,
  );
}

function makeTestMultiColourSource(): TileSource {
  return parseAndSanitizeSVG(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <style>.petal { fill: #D85F78; } .leaf { fill: #587B64; }</style>
      <circle cx="50" cy="50" r="20" fill="#D85F78" stroke="#262027" />
      <rect x="5" y="5" width="20" height="20" fill="none" stroke="#D85F78" />
      <path d="M10 80 L90 80" style="stroke: #d85f78; fill: none; opacity: 0.7;" />
      <circle class="petal" cx="75" cy="25" r="10" />
      <circle class="leaf" cx="25" cy="75" r="10" />
    </svg>`,
    'test-colours.svg',
    320,
  );
}

export const SELF_TESTS: SelfTestCase[] = [
  {
    id: 'p1-malicious-svg',
    phase: 'Phase 1',
    name: 'Malicious SVG neutralised (scripts/on*/external hrefs stripped; #refs & data: kept)',
    run: (): SelfTestResult => {
      const malicious = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)">
        <defs><linearGradient id="g1"><stop offset="0%" stop-color="#8771BC"/></linearGradient></defs>
        <script>window.hacked = true;</script>
        <foreignObject width="50" height="50"><body xmlns="http://www.w3.org/1999/xhtml">hi</body></foreignObject>
        <a href="https://evil.example.com/phish"><rect width="50" height="50" fill="url(#g1)" onclick="evil()"/></a>
        <a href="javascript:alert(2)"><circle cx="50" cy="50" r="20"/></a>
        <image href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" width="10" height="10"/>
      </svg>`;

      const parsed = parseAndSanitizeSVG(malicious, 'evil.svg', malicious.length);
      const out = parsed.svgMarkup.toLowerCase();
      const hasScript = out.includes('<script');
      const hasForeign = out.includes('<foreignobject');
      const hasOnAttr = /\son(load|click|error)=/.test(out);
      const hasJs = out.includes('javascript:');
      const hasExtHref = out.includes('https://evil.example.com');
      const keptDataImg = out.includes('data:image/png;base64,');
      const keptInternalGrad = out.includes('url(#pp_s');

      const passed =
        !hasScript &&
        !hasForeign &&
        !hasOnAttr &&
        !hasJs &&
        !hasExtHref &&
        keptDataImg &&
        keptInternalGrad;

      return {
        id: 'p1-malicious-svg',
        phase: 'Phase 1',
        name: 'Malicious SVG neutralised (scripts/on*/external hrefs stripped; #refs & data: kept)',
        passed,
        expected: 'Zero dangerous tags/attrs/URLs; #ref and data:image/png preserved',
        actual: passed
          ? `Clean (stripped ${parsed.securityReport?.removedElements ?? 0} tags, ${parsed.securityReport?.removedAttributes ?? 0} attrs, ${parsed.securityReport?.strippedExternalRefs ?? 0} external URLs)`
          : `Failed flags: script=${hasScript}, fo=${hasForeign}, on*=${hasOnAttr}, js=${hasJs}, ext=${hasExtHref}, data=${keptDataImg}, ref=${keptInternalGrad}`,
      };
    },
  },
  {
    id: 'p1-malformed-svg',
    phase: 'Phase 1',
    name: 'Malformed SVG rejected',
    run: (): SelfTestResult => {
      let threw = false;
      let msg = '';
      try {
        parseAndSanitizeSVG('<svg><unclosed></svg>', 'broken.svg', 24);
      } catch (err) {
        threw = true;
        msg = err instanceof Error ? err.message : String(err);
      }
      return {
        id: 'p1-malformed-svg',
        phase: 'Phase 1',
        name: 'Malformed SVG rejected',
        passed: threw,
        expected: 'Throws parse error',
        actual: threw ? `Rejected: ${msg}` : 'Did not throw',
      };
    },
  },
  {
    id: 'p1-raster-wrap',
    phase: 'Phase 1',
    name: 'Raster wrapped as SVG TileSource with native dimensions',
    run: (): SelfTestResult => {
      const raster = wrapRasterAsTileSource({
        dataUrl: 'data:image/png;base64,AAAA',
        pixelWidth: 640,
        pixelHeight: 480,
        filename: 'photo.png',
        fileSizeBytes: 1024,
      });
      const passed =
        raster.kind === 'raster' &&
        raster.width === 640 &&
        raster.height === 480 &&
        Math.abs(raster.aspect - 640 / 480) < 1e-6 &&
        raster.svgMarkup.includes('<svg') &&
        raster.svgMarkup.includes('<image');
      return {
        id: 'p1-raster-wrap',
        phase: 'Phase 1',
        name: 'Raster wrapped as SVG TileSource with native dimensions',
        passed,
        expected: '640×480 SVG wrapper',
        actual: `${raster.width}×${raster.height}, hasImage=${raster.svgMarkup.includes('<image')}`,
      };
    },
  },
  {
    id: 'p2-a4-35mm',
    phase: 'Phase 2',
    name: '35 mm tile on A4 portrait → 6 cols × 8.48 rows',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.wholeTilesOnly = false;
      const layout = buildLayout(cfg, src);
      const sec = layout.sections[0];
      const truncRows = Math.floor(sec.exactRows * 100) / 100;
      const passed = sec.exactCols === 6 && truncRows === 8.48;
      return {
        id: 'p2-a4-35mm',
        phase: 'Phase 2',
        name: '35 mm tile on A4 portrait → 6 cols × 8.48 rows',
        passed,
        expected: '6 cols, 8.48 rows',
        actual: `${sec.exactCols} cols, ${truncRows} rows (${sec.placements.length} tiles)`,
      };
    },
  },
  {
    id: 'p2-landscape-unchanged',
    phase: 'Phase 2',
    name: 'Switch A4 to landscape → tile size unchanged (35 × 35 mm)',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.wholeTilesOnly = false;
      const portraitLayout = buildLayout(cfg, src);
      cfg.paper.orientation = 'landscape';
      const landscapeLayout = buildLayout(cfg, src);
      const pSec = portraitLayout.sections[0];
      const lSec = landscapeLayout.sections[0];
      const passed =
        landscapeLayout.pageWidthMm === 297 &&
        landscapeLayout.pageHeightMm === 210 &&
        lSec.tileWidthMm === pSec.tileWidthMm &&
        lSec.tileHeightMm === pSec.tileHeightMm;
      return {
        id: 'p2-landscape-unchanged',
        phase: 'Phase 2',
        name: 'Switch A4 to landscape → tile size unchanged (35 × 35 mm)',
        passed,
        expected: '297×210 mm sheet, tile 35×35 mm',
        actual: `${landscapeLayout.pageWidthMm}×${landscapeLayout.pageHeightMm} mm, tile ${lSec.tileWidthMm}×${lSec.tileHeightMm} mm`,
      };
    },
  },
  {
    id: 'p2-35-to-20',
    phase: 'Phase 2',
    name: '35 mm → 20 mm → smaller tile and more placements',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg35 = createDefaultConfig(src);
      cfg35.tile.wholeTilesOnly = false;
      const l35 = buildLayout(cfg35, src);
      const cfg20 = createDefaultConfig(src);
      cfg20.tile.wholeTilesOnly = false;
      cfg20.tile.widthMm = 20;
      cfg20.tile.heightMm = 20;
      const l20 = buildLayout(cfg20, src);

      const c35 = l35.sections[0].placements.length;
      const c20 = l20.sections[0].placements.length;
      const passed = l20.sections[0].tileWidthMm === 20 && c20 > c35;
      return {
        id: 'p2-35-to-20',
        phase: 'Phase 2',
        name: '35 mm → 20 mm → smaller tile and more placements',
        passed,
        expected: 'tile 20 mm, placements > 35 mm count',
        actual: `35 mm: ${c35} tiles; 20 mm: ${c20} tiles`,
      };
    },
  },
  {
    id: 'p2-edge-clip',
    phase: 'Phase 2',
    name: 'Edge tiles clipped to page/section rectangle',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.wholeTilesOnly = false;
      const layout = buildLayout(cfg, src);
      const svg = buildLayoutSVG(layout, src);
      const sec = layout.sections[0];
      const hasClipDef = svg.includes(
        `<clipPath id="${sec.clipId}"><rect x="0" y="0" width="210" height="297" /></clipPath>`,
      );
      const hasGroupClip = svg.includes(`clip-path="url(#${sec.clipId})"`);
      const passed = hasClipDef && hasGroupClip;
      return {
        id: 'p2-edge-clip',
        phase: 'Phase 2',
        name: 'Edge tiles clipped to page/section rectangle',
        passed,
        expected: 'clipPath 0,0,210,297 applied to section group',
        actual: `hasClipDef=${hasClipDef}, hasGroupClip=${hasGroupClip}`,
      };
    },
  },
  {
    id: 'p2-section-grid-table',
    phase: 'Phase 2',
    name: 'Section grid table (2..16), 2×4 = 105×74.25 mm, prime N→1×N warning',
    run: (): SelfTestResult => {
      const expectedTable: Array<[number, number, number]> = [
        [2, 1, 2],
        [4, 2, 2],
        [6, 2, 3],
        [8, 2, 4],
        [9, 3, 3],
        [10, 2, 5],
        [12, 3, 4],
        [16, 4, 4],
      ];
      const mismatches: string[] = [];
      for (const [n, expC, expR] of expectedTable) {
        const res = resolveSectionGrid(210, 297, {
          count: n,
          gridMode: 'auto',
          manualCols: 1,
          manualRows: 1,
        });
        if (res.cols !== expC || res.rows !== expR) {
          mismatches.push(`${n}->${res.cols}×${res.rows} (exp ${expC}×${expR})`);
        }
      }
      const cfg8 = createDefaultConfig(null);
      cfg8.copies.count = 8;
      const layout8 = buildLayout(cfg8, null);
      const s8 = layout8.sections[0].rect;
      const sizeExact = s8.width === 105 && s8.height === 74.25;

      const primeRes = resolveSectionGrid(210, 297, {
        count: 7,
        gridMode: 'auto',
        manualCols: 1,
        manualRows: 1,
      });
      const primeOk =
        primeRes.cols === 1 && primeRes.rows === 7 && primeRes.primeWarning !== null;

      const passed = mismatches.length === 0 && sizeExact && primeOk;
      return {
        id: 'p2-section-grid-table',
        phase: 'Phase 2',
        name: 'Section grid table (2..16), 2×4 = 105×74.25 mm, prime N→1×N warning',
        passed,
        expected: 'All 8 grid pairs match, 2×4=105×74.25 mm, prime 7→1×7+warning',
        actual: passed
          ? `All matched; 2×4=${s8.width}×${s8.height} mm; prime 7→${primeRes.cols}×${primeRes.rows} (warned)`
          : `mismatches=[${mismatches.join(', ')}], s8=${s8.width}×${s8.height}, prime=${primeRes.cols}×${primeRes.rows}`,
      };
    },
  },
  {
    id: 'p2-manual-grid-validation',
    phase: 'Phase 2',
    name: 'Manual rows × cols validation',
    run: (): SelfTestResult => {
      const bad = resolveSectionGrid(210, 297, {
        count: 6,
        gridMode: 'manual',
        manualCols: 2,
        manualRows: 2,
      });
      const good = resolveSectionGrid(210, 297, {
        count: 6,
        gridMode: 'manual',
        manualCols: 3,
        manualRows: 2,
      });
      const passed =
        bad.error !== null && good.error === null && good.cols === 3 && good.rows === 2;
      return {
        id: 'p2-manual-grid-validation',
        phase: 'Phase 2',
        name: 'Manual rows × cols validation',
        passed,
        expected: '2×2 for 6 returns error; 3×2 for 6 succeeds',
        actual: `badError="${bad.error}", good=${good.cols}×${good.rows}`,
      };
    },
  },
  {
    id: 'p2-fit-vs-fill',
    phase: 'Phase 2',
    name: 'Fit vs Fill uniform scale (2:1 art in 105×148.5 mm section)',
    run: (): SelfTestResult => {
      const wideSrc = makeTestWideSource();
      const cfgFit = createDefaultConfig(wideSrc);
      cfgFit.copies.count = 4;
      cfgFit.sectionContent = { mode: 'single', singleFit: 'fit', singleRotationDeg: 0 };
      const layoutFit = buildLayout(cfgFit, wideSrc);
      const pFit = layoutFit.sections[0].placements[0];

      const cfgFill = createDefaultConfig(wideSrc);
      cfgFill.copies.count = 4;
      cfgFill.sectionContent = { mode: 'single', singleFit: 'fill', singleRotationDeg: 0 };
      const layoutFill = buildLayout(cfgFill, wideSrc);
      const pFill = layoutFill.sections[0].placements[0];

      const fitAspectOk = Math.abs(pFit.widthMm / pFit.heightMm - 2) < 1e-4;
      const fillAspectOk = Math.abs(pFill.widthMm / pFill.heightMm - 2) < 1e-4;
      const fitDimsOk = pFit.widthMm === 105 && pFit.heightMm === 52.5;
      const fillDimsOk = pFill.widthMm === 297 && pFill.heightMm === 148.5;

      const passed = fitAspectOk && fillAspectOk && fitDimsOk && fillDimsOk;
      return {
        id: 'p2-fit-vs-fill',
        phase: 'Phase 2',
        name: 'Fit vs Fill uniform scale (2:1 art in 105×148.5 mm section)',
        passed,
        expected: 'Fit=105×52.5 mm, Fill=297×148.5 mm (2:1 preserved)',
        actual: `Fit=${pFit.widthMm}×${pFit.heightMm} mm, Fill=${pFill.widthMm}×${pFill.heightMm} mm`,
      };
    },
  },
  {
    id: 'p2-determinism',
    phase: 'Phase 2',
    name: 'Determinism: identical config produces identical SVG text',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.copies.count = 4;
      cfg.tile.repeatMode = 'half-drop';
      const svg1 = buildLayoutSVG(buildLayout(cfg, src), src, cfg.colourMap, {
        includeGuides: true,
      });
      const svg2 = buildLayoutSVG(buildLayout(cfg, src), src, cfg.colourMap, {
        includeGuides: true,
      });
      const passed = svg1 === svg2 && svg1.length > 200;
      return {
        id: 'p2-determinism',
        phase: 'Phase 2',
        name: 'Determinism: identical config produces identical SVG text',
        passed,
        expected: 'Exact string equality',
        actual: passed ? `Identical (${svg1.length} chars)` : 'Outputs differed',
      };
    },
  },
  {
    id: 'p3-extract-viewbox-immutable',
    phase: 'Phase 3',
    name: 'Extracted tile viewBox equals selection; original source unchanged',
    run: (): SelfTestResult => {
      const original = makeTestWideSource();
      const origSnapshot = JSON.stringify(original);
      const region = { minX: 25, minY: 10, width: 60, height: 60 };

      const extracted = extractTileSource(original, region);
      const vbMatch =
        extracted.viewBox.minX === 25 &&
        extracted.viewBox.minY === 10 &&
        extracted.viewBox.width === 60 &&
        extracted.viewBox.height === 60;
      const svgHasVb = extracted.svgMarkup.includes('viewBox="25 10 60 60"');
      const originalUnchanged = JSON.stringify(original) === origSnapshot;
      const passed = vbMatch && svgHasVb && originalUnchanged;

      return {
        id: 'p3-extract-viewbox-immutable',
        phase: 'Phase 3',
        name: 'Extracted tile viewBox equals selection; original source unchanged',
        passed,
        expected: 'viewBox="25 10 60 60", original untouched',
        actual: `viewBox="${extracted.viewBox.minX} ${extracted.viewBox.minY} ${extracted.viewBox.width} ${extracted.viewBox.height}", originalUnchanged=${originalUnchanged}`,
      };
    },
  },
  {
    id: 'p4-one-eighth-a4',
    phase: 'Phase 4',
    name: '1/8 on A4 portrait → 2×4 grid and 105 × 74.25 mm each',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.copies.count = 8;
      const layout = buildLayout(cfg, src);
      const sec = layout.sections[0].rect;
      const passed =
        layout.cols === 2 &&
        layout.rows === 4 &&
        sec.width === 105 &&
        sec.height === 74.25;

      return {
        id: 'p4-one-eighth-a4',
        phase: 'Phase 4',
        name: '1/8 on A4 portrait → 2×4 grid and 105 × 74.25 mm each',
        passed,
        expected: '2×4 grid, 105 × 74.25 mm',
        actual: `${layout.cols}×${layout.rows} grid, ${sec.width} × ${sec.height} mm`,
      };
    },
  },
  {
    id: 'p4-prime-seven-warning',
    phase: 'Phase 4',
    name: 'Custom 7 copies gives warning flag',
    run: (): SelfTestResult => {
      const cfg = createDefaultConfig(null);
      cfg.copies.count = 7;
      const layout = buildLayout(cfg, null);
      const passed =
        layout.cols === 1 &&
        layout.rows === 7 &&
        layout.primeWarning !== null &&
        layout.primeWarning.toLowerCase().includes('unusual section shapes');

      return {
        id: 'p4-prime-seven-warning',
        phase: 'Phase 4',
        name: 'Custom 7 copies gives warning flag',
        passed,
        expected: '1×7 grid with unusual section shapes warning',
        actual: `${layout.cols}×${layout.rows}, warning="${layout.primeWarning ?? 'none'}"`,
      };
    },
  },
  {
    id: 'p4-guides-off',
    phase: 'Phase 4',
    name: 'Guides off omits guides group from SVG output',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.copies.count = 4;
      const layout = buildLayout(cfg, src);
      const svgWithGuides = buildLayoutSVG(layout, src, cfg.colourMap, {
        includeGuides: true,
      });
      const svgWithoutGuides = buildLayoutSVG(layout, src, cfg.colourMap, {
        includeGuides: false,
      });
      const hasWhenOn = svgWithGuides.includes('id="guides"');
      const absentWhenOff = !svgWithoutGuides.includes('id="guides"');
      const passed = hasWhenOn && absentWhenOff;

      return {
        id: 'p4-guides-off',
        phase: 'Phase 4',
        name: 'Guides off omits guides group from SVG output',
        passed,
        expected: 'id="guides" present when on, absent when off',
        actual: `hasWhenOn=${hasWhenOn}, absentWhenOff=${absentWhenOff}`,
      };
    },
  },
  {
    id: 'p5-colour-replacement',
    phase: 'Phase 5',
    name: 'Replacing #D85F78 updates fill, stroke, inline style, and CSS class only',
    run: (): SelfTestResult => {
      const src = makeTestMultiColourSource();
      const origSnapshot = JSON.stringify(src);
      const replaced = applyColourMapToSvgInnerContent(src.innerMarkup, {
        '#D85F78': '#7A5EA8',
      });
      const upper = replaced.toUpperCase();
      const oldGone = !upper.includes('#D85F78');
      const newCount = (upper.match(/#7A5EA8/g) ?? []).length;
      const otherUntouched =
        upper.includes('#587B64') && upper.includes('#262027');
      const opacityPreserved = replaced.includes('opacity: 0.7');
      const sourceUnchanged = JSON.stringify(src) === origSnapshot;
      const passed =
        oldGone &&
        newCount === 4 &&
        otherUntouched &&
        opacityPreserved &&
        sourceUnchanged;

      return {
        id: 'p5-colour-replacement',
        phase: 'Phase 5',
        name: 'Replacing #D85F78 updates fill, stroke, inline style, and CSS class only',
        passed,
        expected: '0 #D85F78 remaining, 4 #7A5EA8 replacements, #587B64/#262027 & opacity untouched',
        actual: `oldGone=${oldGone}, newCount=${newCount}, otherUntouched=${otherUntouched}, opacityPreserved=${opacityPreserved}, sourceUnchanged=${sourceUnchanged}`,
      };
    },
  },
  {
    id: 'p6-svg-mm-dimensions',
    phase: 'Phase 6',
    name: 'Exported SVG width/height attributes equal paper size in mm',
    run: async (): Promise<SelfTestResult> => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      const layout = buildLayout(cfg, src);
      const res = exportLayoutToSVG(layout, src, cfg);
      const text = await res.blob.text();
      const passed =
        text.includes('width="210mm"') &&
        text.includes('height="297mm"') &&
        text.includes('viewBox="0 0 210 297"');

      return {
        id: 'p6-svg-mm-dimensions',
        phase: 'Phase 6',
        name: 'Exported SVG width/height equal paper size in mm (210mm × 297mm)',
        passed,
        expected: 'width="210mm" height="297mm" viewBox="0 0 210 297"',
        actual: passed ? 'Matched 210mm × 297mm' : text.slice(0, 140),
      };
    },
  },
  {
    id: 'p6-pdf-a4-page-size',
    phase: 'Phase 6',
    name: 'Exported PDF page size equals 595.28 × 841.89 pt for A4',
    run: async (): Promise<SelfTestResult> => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      const layout = buildLayout(cfg, src);
      const res = await exportLayoutToPDF(layout, src, cfg);
      const wPt = res.meta?.pageWidthPt ?? 0;
      const hPt = res.meta?.pageHeightPt ?? 0;
      const passed =
        Math.abs(wPt - 595.28) < 0.05 &&
        Math.abs(hPt - 841.89) < 0.05 &&
        res.blob.size > 500;

      return {
        id: 'p6-pdf-a4-page-size',
        phase: 'Phase 6',
        name: 'Exported PDF page size equals 595.28 × 841.89 pt for A4',
        passed,
        expected: '595.28 × 841.89 pt',
        actual: `${wPt} × ${hPt} pt (${res.blob.size} bytes)`,
      };
    },
  },
  {
    id: 'p8-motif-clipped-fix',
    phase: 'Motif Guard',
    name: 'Edge-clipped motif detected & fixed cleanly without mutating original source',
    run: (): SelfTestResult => {
      const clippedSrc = parseAndSanitizeSVG(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="95" cy="50" r="18" fill="#C87992"/></svg>',
        'clipped.svg',
        120,
      );
      const snapshot = JSON.stringify(clippedSrc);
      const res = fixTileMotifsSync(clippedSrc, 4);
      const origUnchanged = JSON.stringify(clippedSrc) === snapshot;
      const passed =
        res.beforeAnalysis.status === 'clipped' &&
        res.beforeAnalysis.needsFix &&
        res.kind === 'padded-centered' &&
        res.afterAnalysis.status === 'complete' &&
        !res.afterAnalysis.needsFix &&
        origUnchanged;
      return {
        id: 'p8-motif-clipped-fix',
        phase: 'Motif Guard',
        name: 'Edge-clipped motif detected & fixed cleanly without mutating original source',
        passed,
        expected: 'before=clipped -> padded-centered -> after=complete & source untouched',
        actual: `before=${res.beforeAnalysis.status}, kind=${res.kind}, after=${res.afterAnalysis.status}, needsFix=${res.afterAnalysis.needsFix}, origUnchanged=${origUnchanged}`,
      };
    },
  },
  {
    id: 'p8-motif-wrapped-fix',
    phase: 'Motif Guard',
    name: 'Wrapped tile motifs detected & re-anchored via 3×3 gap projection',
    run: (): SelfTestResult => {
      const wrappedSrc = parseAndSanitizeSVG(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
          <circle cx="5" cy="50" r="12" fill="#8771BC"/>
          <circle cx="95" cy="50" r="12" fill="#8771BC"/>
        </svg>`,
        'wrapped.svg',
        180,
      );
      const snapshot = JSON.stringify(wrappedSrc);
      const res = fixTileMotifsSync(wrappedSrc, 4);
      const origUnchanged = JSON.stringify(wrappedSrc) === snapshot;
      const passed =
        res.beforeAnalysis.status === 'wrapped' &&
        res.kind === 'reanchored' &&
        res.afterAnalysis.status === 'complete' &&
        origUnchanged;
      return {
        id: 'p8-motif-wrapped-fix',
        phase: 'Motif Guard',
        name: 'Wrapped tile motifs detected & re-anchored via 3×3 gap projection',
        passed,
        expected: 'before=wrapped -> reanchored -> after=complete & source untouched',
        actual: `before=${res.beforeAnalysis.status}, kind=${res.kind}, after=${res.afterAnalysis.status}, origUnchanged=${origUnchanged}`,
      };
    },
  },
  {
    id: 'p8-whole-tiles-only',
    phase: 'Motif Guard',
    name: 'Whole-tiles-only uniformly scales 20 mm tile to fit integer grid on A4',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.wholeTilesOnly = true;
      cfg.tile.widthMm = 20;
      cfg.tile.heightMm = 20;
      const layout = buildLayout(cfg, src);
      const sec = layout.sections[0];
      const allInside = sec.placements.every(
        (p) =>
          p.xMm >= -0.01 &&
          p.yMm >= -0.01 &&
          p.xMm + p.widthMm <= 210.01 &&
          p.yMm + p.heightMm <= 297.01 &&
          Math.abs(p.widthMm - p.heightMm) < 1e-4,
      );
      const passed =
        sec.wholeTileAdjustedFromMm === 20 &&
        (sec.wholeTileCols ?? 0) * (sec.wholeTileRows ?? 0) === sec.placements.length &&
        allInside;
      return {
        id: 'p8-whole-tiles-only',
        phase: 'Motif Guard',
        name: 'Whole-tiles-only uniformly scales 20 mm tile to fit integer grid on A4',
        passed,
        expected: 'Integer cols×rows inside 210×297 mm, uniform scale',
        actual: `${sec.wholeTileCols}×${sec.wholeTileRows} (${sec.tileWidthMm}×${sec.tileHeightMm} mm), allInside=${allInside}`,
      };
    },
  },
  {
    id: 'p8-seamless-3x3-check',
    phase: 'Motif Guard',
    name: 'Seamless 3×3 check passes all 6 rules after motif repair',
    run: (): SelfTestResult => {
      const clippedSrc = parseAndSanitizeSVG(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="95" cy="50" r="18" fill="#C87992"/></svg>',
        'clipped.svg',
        120,
      );
      const cfg = createDefaultConfig(clippedSrc);
      const fixed = fixTileMotifsSync(clippedSrc, 4).fixedSource;
      const preAnalysis = analyzeTileMotifsSync(fixed, 4);
      const reportBefore = validateSeamless3x3(clippedSrc, cfg, 4);
      const reportAfter = validateSeamless3x3(fixed, cfg, 4, preAnalysis);
      const passed =
        !reportBefore.allPassed &&
        reportAfter.allPassed &&
        reportAfter.checks.length === 6;
      return {
        id: 'p8-seamless-3x3-check',
        phase: 'Motif Guard',
        name: 'Seamless 3×3 check passes all 6 rules after motif repair',
        passed,
        expected: 'Before fails; after passes 6/6 checks',
        actual: `beforePassed=${reportBefore.allPassed}, afterPassed=${reportAfter.allPassed} (${reportAfter.checks.filter((c) => c.passed).length}/6)`,
      };
    },
  },
  {
    id: 'cov-1-a4-full-bounds',
    phase: 'Coverage',
    name: 'A4 portrait, 35 mm tile, 1 copy covers full 0..210 × 0..297 mm',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.copies.count = 1;
      cfg.sectionContent.mode = 'repeat';
      cfg.tile.widthMm = 35;
      cfg.tile.heightMm = 35;
      const layout = buildLayout(cfg, src);
      const placements = layout.sections[0].placements;
      const minX = Math.min(...placements.map((p) => p.xMm));
      const maxX = Math.max(...placements.map((p) => p.xMm + p.widthMm));
      const minY = Math.min(...placements.map((p) => p.yMm));
      const maxY = Math.max(...placements.map((p) => p.yMm + p.heightMm));
      const passed = minX <= 0 && maxX >= 210 && minY <= 0 && maxY >= 297;
      return {
        id: 'cov-1-a4-full-bounds',
        phase: 'Coverage',
        name: 'A4 portrait, 35 mm tile, 1 copy covers full 0..210 × 0..297 mm',
        passed,
        expected: 'minX<=0, maxX>=210, minY<=0, maxY>=297',
        actual: `X=[${minX}, ${maxX}], Y=[${minY}, ${maxY}] (${placements.length} tiles)`,
      };
    },
  },
  {
    id: 'cov-2-origins-and-rotation',
    phase: 'Coverage',
    name: 'Centre, top-left, manual (12, 7) + rotation 30° cover all 4 A4 corners',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const corners: Array<[number, number]> = [
        [0, 0],
        [210, 0],
        [0, 297],
        [210, 297],
      ];
      const cases: Array<{
        label: string;
        originMode: TileOriginMode;
        ox: number;
        oy: number;
        rot: number;
      }> = [
        { label: 'top-left 0°', originMode: 'top-left', ox: 0, oy: 0, rot: 0 },
        { label: 'center 0°', originMode: 'center', ox: 0, oy: 0, rot: 0 },
        { label: 'manual(12,7) 0°', originMode: 'manual', ox: 12, oy: 7, rot: 0 },
        { label: 'top-left 30°', originMode: 'top-left', ox: 0, oy: 0, rot: 30 },
        { label: 'center 30°', originMode: 'center', ox: 0, oy: 0, rot: 30 },
        { label: 'manual(12,7) 30°', originMode: 'manual', ox: 12, oy: 7, rot: 30 },
      ];
      const failed: string[] = [];
      for (const c of cases) {
        const cfg = createDefaultConfig(src);
        cfg.tile.originMode = c.originMode;
        cfg.tile.originOffsetXMm = c.ox;
        cfg.tile.originOffsetYMm = c.oy;
        cfg.tile.rotationDeg = c.rot;
        const layout = buildLayout(cfg, src);
        if (!allPointsCovered(corners, layout.sections[0].placements)) {
          failed.push(c.label);
        }
      }
      const passed = failed.length === 0;
      return {
        id: 'cov-2-origins-and-rotation',
        phase: 'Coverage',
        name: 'Centre, top-left, manual (12, 7) + rotation 30° cover all 4 A4 corners',
        passed,
        expected: 'All 6 origin/rotation cases cover (0,0), (210,0), (0,297), (210,297)',
        actual: passed ? 'All 6 cases covered all 4 corners' : `Failed: ${failed.join(', ')}`,
      };
    },
  },
  {
    id: 'cov-3-all-papers-and-modes',
    phase: 'Coverage',
    name: 'All paper sizes (A4, A5, Letter × portrait/landscape) & repeat modes cover 4 corners',
    run: (): SelfTestResult => {
      const src = makeTestWideSource();
      const presets: PaperPresetId[] = ['a4', 'a5', 'letter'];
      const orientations: PaperOrientation[] = ['portrait', 'landscape'];
      const modes: RepeatMode[] = ['grid', 'half-drop', 'brick', 'mirror'];
      const failed: string[] = [];
      let checked = 0;

      for (const preset of presets) {
        for (const orientation of orientations) {
          for (const mode of modes) {
            for (const rot of [0, 30]) {
              checked += 1;
              const cfg = createDefaultConfig(src);
              cfg.paper.preset = preset;
              cfg.paper.orientation = orientation;
              cfg.tile.repeatMode = mode;
              cfg.tile.rotationDeg = rot;
              const layout = buildLayout(cfg, src);
              const w = layout.pageWidthMm;
              const h = layout.pageHeightMm;
              const corners: Array<[number, number]> = [
                [0, 0],
                [w, 0],
                [0, h],
                [w, h],
              ];
              if (!allPointsCovered(corners, layout.sections[0].placements)) {
                failed.push(`${preset}-${orientation}-${mode}-${rot}deg`);
              }
            }
          }
        }
      }
      const passed = failed.length === 0;
      return {
        id: 'cov-3-all-papers-and-modes',
        phase: 'Coverage',
        name: 'All paper sizes (A4, A5, Letter × portrait/landscape) & repeat modes cover 4 corners',
        passed,
        expected: `${checked} matrix cases all cover 4 corners`,
        actual: passed ? `All ${checked} combinations covered 4 corners` : `Failed: ${failed.slice(0, 4).join(', ')}`,
      };
    },
  },
  {
    id: 'cov-4-rendered-svg-25-points',
    phase: 'Coverage',
    name: 'Rendered SVG check: 25 points (5×5 grid) all lie inside placed SVG <use> tiles',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.originMode = 'center';
      cfg.tile.rotationDeg = 30;
      const layout = buildLayout(cfg, src);
      const svg = buildLayoutSVG(layout, src);

      const useRegex =
        /<use href="#pp-tile-source" transform="translate\(([-\d.]+), ([-\d.]+)\) rotate\(([-\d.]+)\) scale\(([-\d.]+), ([-\d.]+)\)/g;
      const parsedRects: Array<{
        xMm: number;
        yMm: number;
        widthMm: number;
        heightMm: number;
        rotationDeg: number;
      }> = [];
      let match: RegExpExecArray | null;
      while ((match = useRegex.exec(svg)) !== null) {
        const px = Number(match[1]);
        const py = Number(match[2]);
        const rot = Number(match[3]);
        const sx = Math.abs(Number(match[4]));
        const sy = Math.abs(Number(match[5]));
        const wMm = src.viewBox.width * sx;
        const hMm = src.viewBox.height * sy;
        parsedRects.push({
          xMm: px - wMm / 2,
          yMm: py - hMm / 2,
          widthMm: wMm,
          heightMm: hMm,
          rotationDeg: rot,
        });
      }

      const samplePts: Array<[number, number]> = [];
      for (let iy = 0; iy < 5; iy += 1) {
        for (let ix = 0; ix < 5; ix += 1) {
          samplePts.push([(ix / 4) * 210, (iy / 4) * 297]);
        }
      }
      const coveredCount = samplePts.filter(([x, y]) =>
        parsedRects.some((r) => pointInPlacement(x, y, r)),
      ).length;
      const passed = parsedRects.length > 0 && coveredCount === 25;
      return {
        id: 'cov-4-rendered-svg-25-points',
        phase: 'Coverage',
        name: 'Rendered SVG check: 25 points (5×5 grid) all lie inside placed SVG <use> tiles',
        passed,
        expected: '25/25 sample points covered by parsed SVG <use> tiles',
        actual: `${coveredCount}/25 points covered (${parsedRects.length} SVG <use> placements)`,
      };
    },
  },
  {
    id: 'cov-5-preview-export-identical',
    phase: 'Coverage',
    name: 'Preview SVG and export SVG have identical placements',
    run: async (): Promise<SelfTestResult> => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.originMode = 'manual';
      cfg.tile.originOffsetXMm = 12;
      cfg.tile.originOffsetYMm = 7;
      cfg.tile.rotationDeg = 30;
      const layout = buildLayout(cfg, src);

      const previewSvg = buildLayoutSVG(layout, src, cfg.colourMap, {
        includeGuides: cfg.includeGuidesInExport,
        showRepeatBoundaries: false,
      });
      const exportedRes = exportLayoutToSVG(layout, src, cfg);
      const exportSvg = await exportedRes.blob.text();

      const extractUses = (s: string) =>
        (s.match(/<use href="#pp-tile-source"[^>]*\/>/g) ?? []).join('\n');
      const pUses = extractUses(previewSvg);
      const eUses = extractUses(exportSvg);
      const passed = previewSvg === exportSvg && pUses.length > 0 && pUses === eUses;
      return {
        id: 'cov-5-preview-export-identical',
        phase: 'Coverage',
        name: 'Preview SVG and export SVG have identical placements',
        passed,
        expected: 'Exact SVG and <use> placement parity',
        actual: passed
          ? `Identical (${(pUses.match(/<use /g) ?? []).length} placements)`
          : `Mismatch (preview len=${previewSvg.length}, export len=${exportSvg.length})`,
      };
    },
  },
  {
    id: 'pal-1-preset-expand-hex',
    phase: 'Palettes',
    name: 'Preset palettes contain all 7 presets with exact 6-digit uppercase HEX codes',
    run: (): SelfTestResult => {
      const expectedNames = [
        'Lavender Dreams',
        'Baby Pink',
        'Powder Blue',
        'Sage Green',
        'Butter Yellow',
        'Vintage Christmas',
        'Pastel Rainbow',
      ];
      const namesOk = expectedNames.every((n) =>
        PRESET_PALETTES.some((p) => p.name === n),
      );
      const hexOk = PRESET_PALETTES.every(
        (p) =>
          p.swatches.length >= 2 &&
          p.swatches.every((sw) => /^#[0-9A-F]{6}$/.test(sw)),
      );
      const passed = namesOk && hexOk;
      return {
        id: 'pal-1-preset-expand-hex',
        phase: 'Palettes',
        name: 'Preset palettes contain all 7 presets with exact 6-digit uppercase HEX codes',
        passed,
        expected: '7 presets, all swatches uppercase #RRGGBB',
        actual: `presets=${PRESET_PALETTES.length}, namesOk=${namesOk}, hexOk=${hexOk}`,
      };
    },
  },
  {
    id: 'pal-2-copy-mock-clipboard',
    phase: 'Palettes',
    name: 'Copy writes uppercase #RRGGBB string to clipboard',
    run: async (): Promise<SelfTestResult> => {
      let captured = '';
      const ok = await copyTextWithFallback('#D85F78', {
        writeText: async (txt: string) => {
          captured = txt;
        },
      });
      const passed = ok && captured === '#D85F78';
      return {
        id: 'pal-2-copy-mock-clipboard',
        phase: 'Palettes',
        name: 'Copy writes uppercase #RRGGBB string to clipboard',
        passed,
        expected: 'Clipboard receives "#D85F78"',
        actual: `ok=${ok}, captured="${captured}"`,
      };
    },
  },
  {
    id: 'pal-3-copy-all',
    phase: 'Palettes',
    name: 'Copy all returns comma-separated HEX codes in exact palette order',
    run: (): SelfTestResult => {
      const preset = PRESET_PALETTES[0];
      const formatted = formatPaletteCopyAll(preset.swatches);
      const expected = preset.swatches.join(', ');
      const passed = formatted === expected && formatted.split(', ').length === preset.swatches.length;
      return {
        id: 'pal-3-copy-all',
        phase: 'Palettes',
        name: 'Copy all returns comma-separated HEX codes in exact palette order',
        passed,
        expected,
        actual: formatted,
      };
    },
  },
  {
    id: 'pal-4-create-save-reload',
    phase: 'Palettes',
    name: 'Creating a 3-colour palette saves to localStorage and survives reload',
    run: (): SelfTestResult => {
      const store = new Map<string, string>();
      const mockStorage: Storage = {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => {
          store.delete(k);
        },
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      };
      const created = createCustomPalette('My Test Trio', [
        'd85f78',
        '#8771bc',
        '#abc',
      ]);
      const saved = saveCustomPalettes([created], mockStorage);
      const reloaded = loadCustomPalettes(mockStorage);
      const first = reloaded.palettes[0];
      const passed =
        saved.ok &&
        !reloaded.storageBlocked &&
        reloaded.palettes.length === 1 &&
        first?.name === 'My Test Trio' &&
        JSON.stringify(first?.swatches) ===
          JSON.stringify(['#D85F78', '#8771BC', '#AABBCC']);
      return {
        id: 'pal-4-create-save-reload',
        phase: 'Palettes',
        name: 'Creating a 3-colour palette saves to localStorage and survives reload',
        passed,
        expected: 'Saved & reloaded My Test Trio with [#D85F78, #8771BC, #AABBCC]',
        actual: first
          ? `${first.name}: [${first.swatches.join(', ')}]`
          : 'No palette loaded',
      };
    },
  },
  {
    id: 'pal-5-hex-normalisation',
    phase: 'Palettes',
    name: 'HEX normalisation converts d85f78/#d85f78/#D85 and rejects xyz/#12',
    run: (): SelfTestResult => {
      const a = normalizeHexInput('d85f78');
      const b = normalizeHexInput('#d85f78');
      const c = normalizeHexInput('#D85');
      const bad1 = normalizeHexInput('xyz');
      const bad2 = normalizeHexInput('#12');
      const passed =
        a === '#D85F78' &&
        b === '#D85F78' &&
        c === '#DD8855' &&
        bad1 === null &&
        bad2 === null;
      return {
        id: 'pal-5-hex-normalisation',
        phase: 'Palettes',
        name: 'HEX normalisation converts d85f78/#d85f78/#D85 and rejects xyz/#12',
        passed,
        expected: 'a=#D85F78, b=#D85F78, c=#DD8855, bad1=null, bad2=null',
        actual: `a=${a}, b=${b}, c=${c}, bad1=${bad1}, bad2=${bad2}`,
      };
    },
  },
  {
    id: 'pal-6-validation-limits',
    phase: 'Palettes',
    name: 'Validation rejects < 2 colours, empty name, > 8 colours & invalid HEX',
    run: (): SelfTestResult => {
      const tooFew = validatePaletteDraft('Valid', ['#112233']);
      const emptyName = validatePaletteDraft('   ', ['#112233', '#445566']);
      const tooMany = validatePaletteDraft('Valid', [
        '#111111',
        '#222222',
        '#333333',
        '#444444',
        '#555555',
        '#666666',
        '#777777',
        '#888888',
        '#999999',
      ]);
      const badHex = validatePaletteDraft('Valid', ['#112233', 'xyz']);
      const passed =
        !tooFew.valid &&
        Boolean(tooFew.countError) &&
        !emptyName.valid &&
        Boolean(emptyName.nameError) &&
        !tooMany.valid &&
        Boolean(tooMany.countError) &&
        !badHex.valid &&
        badHex.slotErrors[1] === 'Enter a valid HEX like #D85F78';
      return {
        id: 'pal-6-validation-limits',
        phase: 'Palettes',
        name: 'Validation rejects < 2 colours, empty name, > 8 colours & invalid HEX',
        passed,
        expected: 'All 4 invalid cases rejected with clear errors',
        actual: `tooFew=${!tooFew.valid}, emptyName=${!emptyName.valid}, tooMany=${!tooMany.valid}, badHex=${!badHex.valid}`,
      };
    },
  },
  {
    id: 'pal-7-apply-immutable-source',
    phase: 'Palettes',
    name: 'Applying custom palette updates rendered SVG only and keeps source immutable',
    run: (): SelfTestResult => {
      const original = makeTestMultiColourSource();
      const snapshot = JSON.stringify(original);
      const custom = createCustomPalette('Muted Berry', [
        '#2A1A2E',
        '#9A4C6B',
        '#F2DCE4',
      ]);
      const map = buildLuminanceRankedColourMap(
        ['#D85F78', '#8771BC'],
        custom.swatches,
      );
      const cfg = createDefaultConfig(original);
      cfg.colourMap = map;
      const layout = buildLayout(cfg, original);
      const rendered = buildLayoutSVG(layout, original, cfg.colourMap);
      const untouchedReplaced = applyColourMapToSvgInnerContent(
        '<rect fill="#2E4A3D" /><path fill="#D85F78" />',
        map,
      );
      const passed =
        JSON.stringify(original) === snapshot &&
        !rendered.includes('#D85F78') &&
        untouchedReplaced.includes('#2E4A3D') &&
        !untouchedReplaced.includes('#D85F78');
      return {
        id: 'pal-7-apply-immutable-source',
        phase: 'Palettes',
        name: 'Applying custom palette updates rendered SVG only and keeps source immutable',
        passed,
        expected: 'Source byte-identical, #D85F78 mapped, unrelated #2E4A3D preserved',
        actual: `sourceImmutable=${JSON.stringify(original) === snapshot}, svgHasD85F78=${rendered.includes('#D85F78')}, preserved2E4A3D=${untouchedReplaced.includes('#2E4A3D')}`,
      };
    },
  },
  {
    id: 'pal-8-crud-and-undo',
    phase: 'Palettes',
    name: 'Custom palette Edit, Duplicate, Delete and store Undo work properly',
    run: (): SelfTestResult => {
      const p1 = createCustomPalette('Spring', ['#112233', '#DDEEFF']);
      const edited = { ...p1, name: 'Spring Edited', swatches: ['#223344', '#EEF5FF'] };
      const dup = duplicateCustomPalette(edited, [edited]);
      const afterDelete = [edited, dup].filter((p) => p.id !== edited.id);
      const crudOk =
        dup.name === 'Spring Edited copy' &&
        afterDelete.length === 1 &&
        afterDelete[0].id === dup.id;

      const prev = usePatternStore.getState();
      let undoOk = false;
      try {
        const sentinelMap = { '#A1B2C3': '#123456' };
        usePatternStore.getState().setColourMap(sentinelMap);
        const appliedMap = usePatternStore.getState().config.colourMap;
        usePatternStore.getState().undo();
        const revertedMap = usePatternStore.getState().config.colourMap;
        undoOk =
          appliedMap['#A1B2C3'] === '#123456' &&
          JSON.stringify(revertedMap) === JSON.stringify(prev.config.colourMap);
      } finally {
        usePatternStore.setState({
          source: prev.source,
          config: prev.config,
          history: prev.history,
        });
      }

      const passed = crudOk && undoOk;
      return {
        id: 'pal-8-crud-and-undo',
        phase: 'Palettes',
        name: 'Custom palette Edit, Duplicate, Delete and store Undo work properly',
        passed,
        expected: 'CRUD ops succeed & Undo reverts applied colourMap',
        actual: `crudOk=${crudOk}, undoOk=${undoOk}`,
      };
    },
  },
  {
    id: 'pal-9-corrupt-localstorage',
    phase: 'Palettes',
    name: 'Corrupted or blocked localStorage does not crash and returns safely',
    run: (): SelfTestResult => {
      const corrupt = loadCustomPalettes({
        getItem: () => '{bad json[',
      });
      const invalidShape = loadCustomPalettes({
        getItem: () => JSON.stringify([{ name: '', swatches: ['bad'] }]),
      });
      const blocked = loadCustomPalettes({
        getItem: () => {
          throw new Error('SecurityError');
        },
      });
      const passed =
        corrupt.palettes.length === 0 &&
        !corrupt.storageBlocked &&
        invalidShape.palettes.length === 0 &&
        blocked.palettes.length === 0 &&
        blocked.storageBlocked;
      return {
        id: 'pal-9-corrupt-localstorage',
        phase: 'Palettes',
        name: 'Corrupted or blocked localStorage does not crash and returns safely',
        passed,
        expected: 'Corrupt JSON returns [], throwing storage sets storageBlocked=true',
        actual: `corruptLen=${corrupt.palettes.length}, invalidLen=${invalidShape.palettes.length}, blockedFlag=${blocked.storageBlocked}`,
      };
    },
  },

  // PHASE PATCH — Multiple Paper Sizes
  {
    id: 'pp-1-registry-exact-mm',
    phase: 'Paper Sizes',
    name: 'Registry has A0–A6, US Letter/Legal/Tabloid, Origami 6/15/21 cm in exact mm',
    run: (): SelfTestResult => {
      const expected: Array<[PaperPresetId, number, number]> = [
        ['a0', 841, 1189],
        ['a1', 594, 841],
        ['a2', 420, 594],
        ['a3', 297, 420],
        ['a4', 210, 297],
        ['a5', 148, 210],
        ['a6', 105, 148],
        ['letter', 215.9, 279.4],
        ['legal', 215.9, 355.6],
        ['tabloid', 279.4, 431.8],
        ['origami6cm', 60, 60],
        ['origami15cm', 150, 150],
        ['origami21cm', 210, 210],
      ];
      const bad: string[] = [];
      for (const [id, w, h] of expected) {
        const entry = PAPER_SIZE_REGISTRY.find((p) => p.id === id);
        if (!entry || entry.widthMm !== w || entry.heightMm !== h) {
          bad.push(`${id}=${entry?.widthMm}×${entry?.heightMm}`);
        }
      }
      const passed = bad.length === 0;
      return {
        id: 'pp-1-registry-exact-mm',
        phase: 'Paper Sizes',
        name: 'Registry has A0–A6, US Letter/Legal/Tabloid, Origami 6/15/21 cm in exact mm',
        passed,
        expected: 'All 13 standard presets match exact mm with zero rounding',
        actual: passed ? 'All 13 presets exact' : `Mismatches: ${bad.join(', ')}`,
      };
    },
  },
  {
    id: 'pp-2-a4-byte-identical',
    phase: 'Paper Sizes',
    name: 'A4 regression: Pattern Repeater A4 SVG is byte-identical to pre-patch baseline',
    run: async (): Promise<SelfTestResult> => {
      const literalSquareSrc = makeLiteralSquareSource();
      const cfg = createDefaultConfig(literalSquareSrc);
      const svg = buildLayoutSVG(
        buildLayout(cfg, literalSquareSrc),
        literalSquareSrc,
        cfg.colourMap,
        { includeGuides: true },
      );
      const hash = await sha256Hex(svg);
      const passed =
        svg.length === BASELINE_PR_A4_LEN && hash === BASELINE_PR_A4_SHA256;
      return {
        id: 'pp-2-a4-byte-identical',
        phase: 'Paper Sizes',
        name: 'A4 regression: Pattern Repeater A4 SVG is byte-identical to pre-patch baseline',
        passed,
        expected: `len=${BASELINE_PR_A4_LEN}, sha256=${BASELINE_PR_A4_SHA256.slice(0, 12)}…`,
        actual: `len=${svg.length}, sha256=${hash.slice(0, 12)}…`,
      };
    },
  },
  {
    id: 'pp-3-export-dimensions-all-sizes',
    phase: 'Paper Sizes',
    name: 'All papers export exact mm SVG, exact pt PDF, exact 300 DPI PNG, crop marks & multi-up A4',
    run: (): SelfTestResult => {
      const src = makeLiteralSquareSource();
      const ids = PAPER_SIZE_REGISTRY.filter((p) => p.id !== 'custom').map(
        (p) => p.id,
      );
      const badSvg: string[] = [];
      for (const id of ids) {
        const cfg = createDefaultConfig(src);
        cfg.paper.preset = id;
        const page = resolvePage(id, 'portrait');
        const svg = buildLayoutSVG(buildLayout(cfg, src), src, cfg.colourMap);
        const ok =
          svg.includes(`width="${page.widthMm}mm"`) &&
          svg.includes(`height="${page.heightMm}mm"`) &&
          svg.includes(`viewBox="0 0 ${page.widthMm} ${page.heightMm}"`);
        if (!ok) badSvg.push(id);
      }

      const ptA3 = [Number(mmToPt(297).toFixed(2)), Number(mmToPt(420).toFixed(2))];
      const ptOrig15 = [
        Number(mmToPt(150).toFixed(2)),
        Number(mmToPt(150).toFixed(2)),
      ];
      const pxA3 = [mmToPx(297, 300), mmToPx(420, 300)];
      const pxOrig15 = [mmToPx(150, 300), mmToPx(150, 300)];
      const pxOrig6 = [mmToPx(60, 300), mmToPx(60, 300)];

      const a0CapPlan = computeSafePngExportPlan(resolvePage('a0', 'portrait'), 600);
      const a1CapPlan = computeSafePngExportPlan(resolvePage('a1', 'portrait'), 600);
      const a0CapOk =
        a0CapPlan.wasLowered &&
        a0CapPlan.effectiveDpi === 150 &&
        a0CapPlan.widthPx * a0CapPlan.heightPx <= 100_000_000 &&
        a1CapPlan.wasLowered &&
        a1CapPlan.effectiveDpi === 300;

      const orig6Spec = resolvePage('origami6cm', 'portrait');
      const multiUpPlan = computeMultiUpA4Plan(orig6Spec);
      const baseSvg6 = buildLayoutSVG(
        buildLayout(
          {
            ...createDefaultConfig(src),
            paper: {
              ...createDefaultConfig(src).paper,
              preset: 'origami6cm',
            },
          },
          src,
        ),
        src,
      );
      const multiUpSvg = buildMultiUpA4SVG(baseSvg6, orig6Spec, multiUpPlan);
      const multiUpOk =
        multiUpPlan.eligible &&
        multiUpPlan.count === 12 &&
        multiUpPlan.cols === 3 &&
        multiUpPlan.rows === 4 &&
        multiUpSvg.includes('width="210mm" height="297mm"') &&
        (multiUpSvg.match(/<use href="#pp-multiup-sheet"/g) ?? []).length === 12;

      const cropSvg = addCropMarksToSvg(baseSvg6, 60, 60, 8);
      const cropOk =
        cropSvg.includes('width="76mm" height="76mm"') &&
        cropSvg.includes('id="crop-marks"');

      const fixedDate = new Date(2026, 11, 8);
      const fnameOk =
        buildPatternExportFilename('origami15cm', 'pdf', { date: fixedDate }) ===
        'pattern-origami15cm-20261208.pdf';

      const passed =
        badSvg.length === 0 &&
        ptA3[0] === 841.89 &&
        ptA3[1] === 1190.55 &&
        ptOrig15[0] === 425.2 &&
        ptOrig15[1] === 425.2 &&
        pxA3[0] === 3508 &&
        pxA3[1] === 4961 &&
        pxOrig15[0] === 1772 &&
        pxOrig15[1] === 1772 &&
        pxOrig6[0] === 709 &&
        pxOrig6[1] === 709 &&
        a0CapOk &&
        multiUpOk &&
        cropOk &&
        fnameOk;

      return {
        id: 'pp-3-export-dimensions-all-sizes',
        phase: 'Paper Sizes',
        name: 'All papers export exact mm SVG, exact pt PDF, exact 300 DPI PNG, crop marks & multi-up A4',
        passed,
        expected: 'All SVGs exact mm, A3=3508×4961px, Orig15=1772×1772px, Orig6=709×709px, A0 capped, 12-up A4',
        actual: `badSvg=${badSvg.length}, pxA3=${pxA3.join('×')}, a0Dpi=${a0CapPlan.effectiveDpi}, multiUp=${multiUpPlan.count}, cropOk=${cropOk}`,
      };
    },
  },
  {
    id: 'pp-4-origami-square-lock',
    phase: 'Paper Sizes',
    name: 'Square origami presets (6/15/21 cm) keep equal sides even with landscape orientation',
    run: (): SelfTestResult => {
      const sqIds: PaperPresetId[] = ['origami6cm', 'origami15cm', 'origami21cm'];
      const ok = sqIds.every((id) => {
        const p = resolvePage(id, 'landscape');
        return p.isSquare && p.widthMm === p.heightMm;
      });
      return {
        id: 'pp-4-origami-square-lock',
        phase: 'Paper Sizes',
        name: 'Square origami presets (6/15/21 cm) keep equal sides even with landscape orientation',
        passed: ok,
        expected: 'All 3 origami presets report isSquare=true and widthMm === heightMm',
        actual: `ok=${ok}`,
      };
    },
  },
  {
    id: 'pp-5-tile-preservation-a4-a3-a5',
    phase: 'Paper Sizes',
    name: 'Tile size 35 mm stays unchanged when switching A4 → A3 → A5',
    run: (): SelfTestResult => {
      const prev = usePatternStore.getState();
      let ok = false;
      let widths: number[] = [];
      try {
        usePatternStore.getState().resetAll();
        usePatternStore.getState().updatePaper({ preset: 'a3' });
        const wA3 = usePatternStore.getState().config.tile.widthMm;
        usePatternStore.getState().updatePaper({ preset: 'a5' });
        const wA5 = usePatternStore.getState().config.tile.widthMm;
        widths = [wA3, wA5];
        ok = wA3 === 35 && wA5 === 35;
      } finally {
        usePatternStore.setState({
          source: prev.source,
          config: prev.config,
          history: prev.history,
          sizeNotice: prev.sizeNotice,
        });
      }
      return {
        id: 'pp-5-tile-preservation-a4-a3-a5',
        phase: 'Paper Sizes',
        name: 'Tile size 35 mm stays unchanged when switching A4 → A3 → A5',
        passed: ok,
        expected: '35 mm preserved on both A3 and A5',
        actual: `widths=[${widths.join(', ')}]`,
      };
    },
  },
  {
    id: 'pp-6-store-clamp-and-undo',
    phase: 'Paper Sizes',
    name: 'A4 (35 mm tile) → Origami 6×6 cm clamps tile to 30 mm with notice; single Undo restores both',
    run: (): SelfTestResult => {
      const prev = usePatternStore.getState();
      let clampedW = 0;
      let notice: string | null = null;
      let undoW = 0;
      let undoPreset: PaperPresetId = 'custom';
      try {
        usePatternStore.getState().resetAll();
        usePatternStore.getState().updatePaper({ preset: 'origami6cm' });
        const stAfter = usePatternStore.getState();
        clampedW = stAfter.config.tile.widthMm;
        notice = stAfter.sizeNotice;

        usePatternStore.getState().undo();
        const stUndo = usePatternStore.getState();
        undoW = stUndo.config.tile.widthMm;
        undoPreset = stUndo.config.paper.preset;
      } finally {
        usePatternStore.setState({
          source: prev.source,
          config: prev.config,
          history: prev.history,
          sizeNotice: prev.sizeNotice,
          printLayoutMode: prev.printLayoutMode,
        });
      }
      const passed =
        clampedW === 30 &&
        Boolean(notice && notice.includes('30')) &&
        undoPreset === 'a4' &&
        undoW === 35;
      return {
        id: 'pp-6-store-clamp-and-undo',
        phase: 'Paper Sizes',
        name: 'A4 (35 mm tile) → Origami 6×6 cm clamps tile to 30 mm with notice; single Undo restores both',
        passed,
        expected: 'Clamped to 30 mm with notice; Undo restores A4 & 35 mm',
        actual: `clamped=${clampedW}, notice="${notice ?? ''}", undo=${undoPreset}@${undoW}mm`,
      };
    },
  },
  {
    id: 'pp-7-a3-rotated-halfdrop-coverage',
    phase: 'Paper Sizes',
    name: 'A3 portrait with 30° rotated half-drop tiles covers all 4 corners cleanly',
    run: (): SelfTestResult => {
      const src = makeLiteralSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.paper.preset = 'a3';
      cfg.tile.repeatMode = 'half-drop';
      cfg.tile.rotationDeg = 30;
      const layout = buildLayout(cfg, src);
      const corners: Array<[number, number]> = [
        [0, 0],
        [297, 0],
        [0, 420],
        [297, 420],
      ];
      const passed = allPointsCovered(corners, layout.sections[0].placements);
      return {
        id: 'pp-7-a3-rotated-halfdrop-coverage',
        phase: 'Paper Sizes',
        name: 'A3 portrait with 30° rotated half-drop tiles covers all 4 corners cleanly',
        passed,
        expected: 'All 4 A3 corners covered',
        actual: passed
          ? `Covered (${layout.sections[0].placements.length} tiles)`
          : 'Missing corner coverage',
      };
    },
  },
  {
    id: 'pp-9-copies-per-sheet-sizes',
    phase: 'Paper Sizes',
    name: 'Copies grid adapts to A3, square Origami (cols ≥ rows) & disables < 20 mm sections',
    run: (): SelfTestResult => {
      const a3Eight = resolveSectionGrid(297, 420, {
        count: 8,
        gridMode: 'auto',
        manualCols: 1,
        manualRows: 1,
      });
      const a3DimsOk =
        a3Eight.cols === 2 &&
        a3Eight.rows === 4 &&
        297 / a3Eight.cols === 148.5 &&
        420 / a3Eight.rows === 105;

      const sqFour = resolveSectionGrid(150, 150, {
        count: 4,
        gridMode: 'auto',
        manualCols: 1,
        manualRows: 1,
      });
      const sqSix = resolveSectionGrid(150, 150, {
        count: 6,
        gridMode: 'auto',
        manualCols: 1,
        manualRows: 1,
      });
      const sqOk =
        sqFour.cols === 2 &&
        sqFour.rows === 2 &&
        sqSix.cols === 3 &&
        sqSix.rows === 2;

      const orig6Eight = isSectionGridUsable(
        60,
        60,
        { count: 8, gridMode: 'auto', manualCols: 1, manualRows: 1 },
        20,
      );
      const orig6Four = isSectionGridUsable(
        60,
        60,
        { count: 4, gridMode: 'auto', manualCols: 1, manualRows: 1 },
        20,
      );
      const disabledOk = !orig6Eight.usable && orig6Four.usable;
      const passed = a3DimsOk && sqOk && disabledOk;
      return {
        id: 'pp-9-copies-per-sheet-sizes',
        phase: 'Paper Sizes',
        name: 'Copies grid adapts to A3, square Origami (cols ≥ rows) & disables < 20 mm sections',
        passed,
        expected: 'A3 1/8=2×4 (148.5×105); sq 4→2×2, 6→3×2; Origami 6×6 1/8 unusable',
        actual: `a3=${a3Eight.cols}×${a3Eight.rows}, sq=${sqFour.cols}×${sqFour.rows}/${sqSix.cols}×${sqSix.rows}, orig6(8)=${orig6Eight.usable}`,
      };
    },
  },
  {
    id: 'pp-10-custom-input-validation',
    phase: 'Paper Sizes',
    name: 'Custom paper input validation rejects 0, -5, abc, 20, 2000 and accepts 148.5 mm',
    run: (): SelfTestResult => {
      const invalids = ['0', '-5', 'abc', '20', '2000', ''].map((raw) =>
        validateCustomDimensionInput(raw, 'mm'),
      );
      const valid = validateCustomDimensionInput('148.5', 'mm');
      const sqPage = resolvePage('custom', 'portrait', {
        widthMm: 148.5,
        heightMm: 148.5,
      });
      const passed =
        invalids.every((r) => !r.valid && r.error !== null) &&
        valid.valid &&
        valid.valueMm === 148.5 &&
        sqPage.isSquare;
      return {
        id: 'pp-10-custom-input-validation',
        phase: 'Paper Sizes',
        name: 'Custom paper input validation rejects 0, -5, abc, 20, 2000 and accepts 148.5 mm',
        passed,
        expected: 'Rejects all invalid bounds/text; accepts 148.5 mm; square lock valid',
        actual: `allInvalidRejected=${invalids.every((r) => !r.valid)}, 148.5=${valid.valueMm}, sq=${sqPage.isSquare}`,
      };
    },
  },
  {
    id: 'pp-11-unit-toggle-display-only',
    phase: 'Paper Sizes',
    name: 'Unit toggle (mm / cm / inch) formats display labels without altering internal mm',
    run: (): SelfTestResult => {
      const page = resolvePage('origami15cm', 'portrait');
      const mmStr = formatSize(page, 'mm', true);
      const cmStr = formatSize(page, 'cm', true);
      const inStr = formatSize(page, 'inch', true);
      const passed =
        page.widthMm === 150 &&
        page.heightMm === 150 &&
        mmStr.includes('150 × 150 mm') &&
        mmStr.includes('Square sheet') &&
        cmStr.includes('15 × 15 cm') &&
        inStr.includes('5.91 × 5.91 in');
      return {
        id: 'pp-11-unit-toggle-display-only',
        phase: 'Paper Sizes',
        name: 'Unit toggle (mm / cm / inch) formats display labels without altering internal mm',
        passed,
        expected: '150×150 mm == 15×15 cm == 5.91×5.91 in, internal widthMm=150 untouched',
        actual: `mm="${mmStr}", cm="${cmStr}", in="${inStr}"`,
      };
    },
  },
  {
    id: 'pp-12-a0-20k-cap-coverage',
    phase: 'Paper Sizes',
    name: 'Tiny 5 mm tile on A0 hits 20,000 cap cleanly with minimum width hint & full 4-corner coverage',
    run: (): SelfTestResult => {
      const src = makeLiteralSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.paper.preset = 'a0';
      cfg.tile.widthMm = 5;
      cfg.tile.heightMm = 5;
      const layout = buildLayout(cfg, src);
      const sec = layout.sections[0];
      const corners: Array<[number, number]> = [
        [0, 0],
        [841, 0],
        [0, 1189],
        [841, 1189],
      ];
      const covered = allPointsCovered(corners, sec.placements);
      const passed =
        sec.placements.length <= MAX_TOTAL_PLACEMENTS &&
        sec.placements.length > 0 &&
        Boolean(
          layout.placementLimitWarning?.includes('Suggested minimum tile width:'),
        ) &&
        covered;
      return {
        id: 'pp-12-a0-20k-cap-coverage',
        phase: 'Paper Sizes',
        name: 'Tiny 5 mm tile on A0 hits 20,000 cap cleanly with minimum width hint & full 4-corner coverage',
        passed,
        expected: '<= 20000 placements, suggested min tile warning, all 4 A0 corners covered',
        actual: `${sec.placements.length} tiles (tile ${sec.tileWidthMm} mm), covered=${covered}`,
      };
    },
  },
  {
    id: 'pp-13-determinism-all-papers',
    phase: 'Paper Sizes',
    name: 'Determinism holds across every registered paper size preset',
    run: (): SelfTestResult => {
      const src = makeLiteralSquareSource();
      const ids = PAPER_SIZE_REGISTRY.filter((p) => p.id !== 'custom').map(
        (p) => p.id,
      );
      const failed: string[] = [];
      for (const id of ids) {
        const cfg = createDefaultConfig(src);
        cfg.paper.preset = id;
        const svg1 = buildLayoutSVG(buildLayout(cfg, src), src, cfg.colourMap);
        const svg2 = buildLayoutSVG(buildLayout(cfg, src), src, cfg.colourMap);
        if (svg1 !== svg2 || svg1.length < 100) {
          failed.push(id);
        }
      }
      const passed = failed.length === 0;
      return {
        id: 'pp-13-determinism-all-papers',
        phase: 'Paper Sizes',
        name: 'Determinism holds across every registered paper size preset',
        passed,
        expected: `${ids.length}/${ids.length} paper sizes identical across runs`,
        actual: passed
          ? `All ${ids.length} paper sizes deterministic`
          : `Failed: ${failed.join(', ')}`,
      };
    },
  },
];

export const ACCEPTANCE_TESTS: SelfTestCase[] = [
  {
    id: 'acc-1-basic-repeat',
    phase: 'Spec 1',
    name: 'Test 1 — Basic repeat (35 mm on A4 portrait → 6 × 8.48)',
    run: SELF_TESTS.find((t) => t.id === 'p2-a4-35mm')!.run,
  },
  {
    id: 'acc-2-no-stretching',
    phase: 'Spec 2',
    name: 'Test 2 — No stretching (uniform scale across Repeat, Fit, and Fill)',
    run: (): SelfTestResult => {
      const wide = makeTestWideSource(); // 2:1
      const cfgRepeat = createDefaultConfig(wide);
      const lRep = buildLayout(cfgRepeat, wide);
      const pRep = lRep.sections[0].placements[0];
      const repRatioOk = Math.abs(pRep.widthMm / pRep.heightMm - 2) < 1e-4;

      const cfgFit = createDefaultConfig(wide);
      cfgFit.sectionContent = { mode: 'single', singleFit: 'fit', singleRotationDeg: 0 };
      const pFit = buildLayout(cfgFit, wide).sections[0].placements[0];
      const fitRatioOk = Math.abs(pFit.widthMm / pFit.heightMm - 2) < 1e-4;

      const cfgFill = createDefaultConfig(wide);
      cfgFill.sectionContent = { mode: 'single', singleFit: 'fill', singleRotationDeg: 0 };
      const pFill = buildLayout(cfgFill, wide).sections[0].placements[0];
      const fillRatioOk = Math.abs(pFill.widthMm / pFill.heightMm - 2) < 1e-4;

      const passed = repRatioOk && fitRatioOk && fillRatioOk;
      return {
        id: 'acc-2-no-stretching',
        phase: 'Spec 2',
        name: 'Test 2 — No stretching (uniform scale across Repeat, Fit, and Fill)',
        passed,
        expected: '2:1 aspect preserved in Repeat, Fit, and Fill',
        actual: `Repeat=${(pRep.widthMm / pRep.heightMm).toFixed(3)}, Fit=${(pFit.widthMm / pFit.heightMm).toFixed(3)}, Fill=${(pFill.widthMm / pFill.heightMm).toFixed(3)}`,
      };
    },
  },
  {
    id: 'acc-3-tile-resizing',
    phase: 'Spec 3',
    name: 'Test 3 — Tile resizing (35 mm → 20 mm increases placements)',
    run: SELF_TESTS.find((t) => t.id === 'p2-35-to-20')!.run,
  },
  {
    id: 'acc-4-colour-replacement',
    phase: 'Spec 4',
    name: 'Test 4 — Colour replacement (#D85F78 across fill/stroke/style/class)',
    run: SELF_TESTS.find((t) => t.id === 'p5-colour-replacement')!.run,
  },
  {
    id: 'acc-5-edge-clipping',
    phase: 'Spec 5',
    name: 'Test 5 — Edge clipping (section clipPath matches sheet bounds)',
    run: SELF_TESTS.find((t) => t.id === 'p2-edge-clip')!.run,
  },
  {
    id: 'acc-6-source-preservation',
    phase: 'Spec 6',
    name: 'Test 6 — Source preservation (immutable after extract, colour & layout edits)',
    run: (): SelfTestResult => {
      const original = makeTestMultiColourSource();
      const snapshot = JSON.stringify(original);
      const extracted = extractTileSource(original, {
        minX: 10,
        minY: 10,
        width: 50,
        height: 50,
      });
      const cfg = createDefaultConfig(extracted);
      cfg.colourMap = { '#D85F78': '#8771BC' };
      cfg.copies.count = 4;
      const layout = buildLayout(cfg, extracted);
      buildLayoutSVG(layout, extracted, cfg.colourMap);
      const preserved = JSON.stringify(original) === snapshot;

      return {
        id: 'acc-6-source-preservation',
        phase: 'Spec 6',
        name: 'Test 6 — Source preservation (original immutable across all edits)',
        passed: preserved,
        expected: 'Original TileSource byte-identical after extract + colour + layout',
        actual: preserved ? 'Preserved byte-identical' : 'Original mutated!',
      };
    },
  },
  {
    id: 'acc-7-pdf-page-size',
    phase: 'Spec 7',
    name: 'Test 7 — PDF page size (595.28 × 841.89 pt for A4)',
    run: SELF_TESTS.find((t) => t.id === 'p6-pdf-a4-page-size')!.run,
  },
  {
    id: 'acc-copies-grid',
    phase: 'Copies',
    name: 'Copies Per Sheet — 1/2..1/16 grid, 1/8 = 105×74.25 mm, prime 7 warning',
    run: SELF_TESTS.find((t) => t.id === 'p2-section-grid-table')!.run,
  },
  {
    id: 'acc-copies-manual-guides',
    phase: 'Copies',
    name: 'Copies Per Sheet — Manual grid validation & guides-off exclusion',
    run: (): SelfTestResult => {
      const r1 = SELF_TESTS.find((t) => t.id === 'p2-manual-grid-validation')!.run() as SelfTestResult;
      const r2 = SELF_TESTS.find((t) => t.id === 'p4-guides-off')!.run() as SelfTestResult;
      const passed = r1.passed && r2.passed;
      return {
        id: 'acc-copies-manual-guides',
        phase: 'Copies',
        name: 'Copies Per Sheet — Manual grid validation & guides-off exclusion',
        passed,
        expected: 'Manual mismatch errors & guides off omits <g id="guides">',
        actual: `manual=${r1.passed}, guidesOff=${r2.passed}`,
      };
    },
  },
  {
    id: 'acc-20k-cap',
    phase: 'Hardening',
    name: 'Hardening — 1 mm tile hits 20,000 cap, warns & scales tile uniformly without dropping edges',
    run: (): SelfTestResult => {
      const src = makeTestSquareSource();
      const cfg = createDefaultConfig(src);
      cfg.tile.wholeTilesOnly = false;
      cfg.tile.widthMm = 1;
      cfg.tile.heightMm = 1;
      const layout = buildLayout(cfg, src);
      const sec = layout.sections[0];
      const total = layout.sections.reduce((acc, s) => acc + s.placements.length, 0);
      const minX = Math.min(...sec.placements.map((p) => p.xMm));
      const maxX = Math.max(...sec.placements.map((p) => p.xMm + p.widthMm));
      const minY = Math.min(...sec.placements.map((p) => p.yMm));
      const maxY = Math.max(...sec.placements.map((p) => p.yMm + p.heightMm));
      const fullCoverage = minX <= 0 && maxX >= 210 && minY <= 0 && maxY >= 297;
      const passed =
        total <= MAX_TOTAL_PLACEMENTS &&
        total > 0 &&
        sec.tileWidthMm > 1 &&
        fullCoverage &&
        layout.placementLimitWarning !== null;
      return {
        id: 'acc-20k-cap',
        phase: 'Hardening',
        name: 'Hardening — 1 mm tile hits 20,000 cap, warns & scales tile uniformly without dropping edges',
        passed,
        expected: '<= 20000 placements, tile > 1 mm, full coverage & warning',
        actual: `${total} placements (tile ${sec.tileWidthMm} mm), coverage=${fullCoverage}, warning="${layout.placementLimitWarning ?? 'none'}"`,
      };
    },
  },
];

export async function runTestSuite(cases: SelfTestCase[]): Promise<SelfTestResult[]> {
  const results: SelfTestResult[] = [];
  for (const test of cases) {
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

export function runAllSelfTests(): Promise<SelfTestResult[]> {
  return runTestSuite(SELF_TESTS);
}

export function runAcceptanceTests(): Promise<SelfTestResult[]> {
  return runTestSuite(ACCEPTANCE_TESTS);
}
