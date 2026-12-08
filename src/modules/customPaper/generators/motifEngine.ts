import { getMaxMotifOrTileSizeMm } from '../../../lib/paperSizes';
import { normalizeHexStrict } from '../colourUtils';
import { PlaceMotifsResult, placeMotifs } from '../placementEngine';
import {
  ControlSchemaItem,
  MotifLayoutMode,
  PageSpec,
  SVGFragment,
} from '../types';

export function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export interface MotifPackSettingsBase {
  motif: string;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export interface MotifSymbolDef<TMotif extends string = string> {
  id: TMotif;
  label: string;
  viewBox: {
    minX: number;
    minY: number;
    width: number;
    height: number;
  };
  rotatable: boolean;
  buildInner: (colour: string, background: string) => string;
}

export function getMotifDef<TMotif extends string>(
  defs: readonly MotifSymbolDef<TMotif>[],
  motifId: string,
): MotifSymbolDef<TMotif> {
  return defs.find((d) => d.id === motifId) ?? defs[0];
}

export function computeMotifPackPlacement<TMotif extends string>(
  settings: MotifPackSettingsBase,
  defs: readonly MotifSymbolDef<TMotif>[],
  page: PageSpec,
): {
  result: PlaceMotifsResult;
  def: MotifSymbolDef<TMotif>;
  effectiveRotationDeg: number;
} {
  const def = getMotifDef(defs, settings.motif);
  const maxSize = Math.max(6, getMaxMotifOrTileSizeMm(page));
  const mw = Math.max(6, Math.min(maxSize, settings.sizeMm));
  const mh = mw * (def.viewBox.height / def.viewBox.width);
  const effectiveRotationDeg = def.rotatable ? (settings.rotationDeg ?? 0) : 0;

  const result = placeMotifs({
    page,
    motifWidthMm: mw,
    motifHeightMm: mh,
    gapXMm: settings.gapXMm,
    gapYMm: settings.gapYMm,
    safeMarginMm: settings.safeMarginMm,
    layoutMode: settings.layoutMode,
    fillEvenly: settings.fillEvenly,
    rotationDeg: effectiveRotationDeg,
  });

  return { result, def, effectiveRotationDeg };
}

export function generateMotifPackFragment<TMotif extends string>(
  symbolPrefix: string,
  settings: MotifPackSettingsBase,
  defsList: readonly MotifSymbolDef<TMotif>[],
  page: PageSpec,
  background: string,
): SVGFragment {
  const { result, def } = computeMotifPackPlacement(settings, defsList, page);
  const mainColour = normalizeHexStrict(settings.colour) ?? '#8771BC';
  const symId = `cp-${symbolPrefix}-${def.id}-${page.widthMm}x${page.heightMm}`;
  const vb = `${def.viewBox.minX} ${def.viewBox.minY} ${def.viewBox.width} ${def.viewBox.height}`;

  const defsMarkup = [
    `    <symbol id="${symId}" viewBox="${vb}">`,
    def.buildInner(mainColour, background),
    `    </symbol>`,
  ].join('\n');

  const uses = result.placements.map((p) => {
    const mw = p.motifWidthMm;
    const mh = p.motifHeightMm;
    if (Math.abs(p.rotationDeg) < 1e-4) {
      const x = round4(p.centerXMm - mw / 2);
      const y = round4(p.centerYMm - mh / 2);
      return `    <use href="#${symId}" x="${x}" y="${y}" width="${mw}" height="${mh}" />`;
    }
    const x = round4(-mw / 2);
    const y = round4(-mh / 2);
    return `    <use href="#${symId}" x="${x}" y="${y}" width="${mw}" height="${mh}" transform="translate(${p.centerXMm} ${p.centerYMm}) rotate(${p.rotationDeg})" />`;
  });

  return {
    defs: defsMarkup,
    elements: uses.join('\n'),
  };
}

export function buildMotifPackControlsSchema<TSettings extends MotifPackSettingsBase>(
  defs: readonly MotifSymbolDef[],
  colourLabel = 'Motif colour',
): ControlSchemaItem<TSettings>[] {
  const rotatableIds = new Set(defs.filter((d) => d.rotatable).map((d) => d.id));

  return [
    { id: 'colour', type: 'colour', label: colourLabel },
    {
      id: 'sizeMm',
      type: 'slider',
      label: 'Size',
      min: 6,
      max: 60,
      step: 0.5,
      unit: 'mm',
    },
    {
      id: 'gapXMm',
      type: 'slider',
      label: 'Horizontal spacing',
      min: 0,
      max: 50,
      step: 0.5,
      unit: 'mm',
    },
    {
      id: 'gapYMm',
      type: 'slider',
      label: 'Vertical spacing',
      min: 0,
      max: 50,
      step: 0.5,
      unit: 'mm',
    },
    {
      id: 'rotationDeg',
      type: 'angle',
      label: 'Rotation',
      min: 0,
      max: 360,
      step: 1,
      unit: '°',
      hiddenWhen: (settings) => !rotatableIds.has(settings.motif),
    },
    {
      id: 'layoutMode',
      type: 'segmented',
      label: 'Layout',
      options: [
        { value: 'grid', label: 'Grid' },
        { value: 'half-drop', label: 'Half-drop' },
        { value: 'brick', label: 'Brick' },
      ],
    },
    {
      id: 'safeMarginMm',
      type: 'slider',
      label: 'Edge safe margin',
      min: 3,
      max: 20,
      step: 0.5,
      unit: 'mm',
    },
    {
      id: 'fillEvenly',
      type: 'toggle',
      label: 'Fill the page evenly',
    },
  ];
}
