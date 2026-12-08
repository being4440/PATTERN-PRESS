import { normalizeHexStrict } from './colourUtils';
import { generatePatternFragment } from './generators';
import { PageSpec, PaperConfig } from './types';

export const A4_PORTRAIT_PAGE: PageSpec = {
  widthMm: 210,
  heightMm: 297,
  orientation: 'portrait',
  label: '210 x 297 mm · Portrait',
};

/**
 * Single source of truth for Custom Colour Paper SVG generation.
 * Preview, SVG export, PDF export, and PNG export must all consume this exact output.
 */
export function buildPaperSVG(
  config: PaperConfig,
  page: PageSpec = A4_PORTRAIT_PAGE,
): string {
  const bg = normalizeHexStrict(config.background) ?? '#FAF7F2';
  const w = page.widthMm;
  const h = page.heightMm;

  if (config.category === 'none') {
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">`,
      `  <rect x="0" y="0" width="${w}" height="${h}" fill="${bg}" />`,
      `</svg>`,
    ].join('\n');
  }

  const fragment = generatePatternFragment(config, page);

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
