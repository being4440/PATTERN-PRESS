import { PageSpec, resolvePage } from '../../lib/paperSizes';
import { normalizeHexStrict } from './colourUtils';
import { generatePatternFragment } from './generators';
import { PaperConfig, PaperSheetConfig } from './types';

export const DEFAULT_PAPER_SHEET_CONFIG: PaperSheetConfig = {
  selection: 'a4',
  orientation: 'portrait',
  customWidthMm: 210,
  customHeightMm: 297,
  displayUnit: 'mm',
  lockSquare: false,
};

export const A4_PORTRAIT_PAGE: PageSpec = resolvePage('a4', 'portrait');

export function resolveCustomPaperPage(config: PaperConfig): PageSpec {
  const sheet = config.paper ?? DEFAULT_PAPER_SHEET_CONFIG;
  return resolvePage(sheet.selection, sheet.orientation, {
    widthMm: sheet.customWidthMm,
    heightMm: sheet.customHeightMm,
  });
}

/**
 * Single source of truth for Custom Colour Paper SVG generation.
 * Preview, SVG export, PDF export, and PNG export must all consume this exact output.
 */
export function buildPaperSVG(
  config: PaperConfig,
  page?: PageSpec,
): string {
  const resolvedPage = page ?? resolveCustomPaperPage(config);
  const bg = normalizeHexStrict(config.background) ?? '#FAF7F2';
  const w = resolvedPage.widthMm;
  const h = resolvedPage.heightMm;

  if (config.category === 'none') {
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">`,
      `  <rect x="0" y="0" width="${w}" height="${h}" fill="${bg}" />`,
      `</svg>`,
    ].join('\n');
  }

  const fragment = generatePatternFragment(config, resolvedPage);

  const defsBlock = fragment.defs
    ? `  <defs>\n${fragment.defs}\n  </defs>\n`
    : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">`,
    `${defsBlock}  <rect x="0" y="0" width="${w}" height="${h}" fill="${bg}" />`,
    `  <g id="custom-paper-pattern">\n${fragment.elements}\n  </g>`,
    `</svg>`,
  ].join('\n');
}
