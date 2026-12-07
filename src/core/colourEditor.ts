import { ColourToken } from './types';

const NAMED_COLOURS: Record<string, string> = {
  aliceblue: '#F0F8FF',
  antiquewhite: '#FAEBD7',
  aqua: '#00FFFF',
  aquamarine: '#7FFFD4',
  azure: '#F0FFFF',
  beige: '#F5F5DC',
  bisque: '#FFE4C4',
  black: '#000000',
  blanchedalmond: '#FFEBCD',
  blue: '#0000FF',
  blueviolet: '#8A2BE2',
  brown: '#A52A2A',
  burlywood: '#DEB887',
  cadetblue: '#5F9EA0',
  chartreuse: '#7FFF00',
  chocolate: '#D2691E',
  coral: '#FF7F50',
  cornflowerblue: '#6495ED',
  cornsilk: '#FFF8DC',
  crimson: '#DC143C',
  cyan: '#00FFFF',
  darkblue: '#00008B',
  darkcyan: '#008B8B',
  darkgoldenrod: '#B8860B',
  darkgray: '#A9A9A9',
  darkgreen: '#006400',
  darkgrey: '#A9A9A9',
  darkkhaki: '#BDB76B',
  darkmagenta: '#8B008B',
  darkolivegreen: '#556B2F',
  darkorange: '#FF8C00',
  darkorchid: '#9932CC',
  darkred: '#8B0000',
  darksalmon: '#E9967A',
  darkseagreen: '#8FBC8F',
  darkslateblue: '#483D8B',
  darkslategray: '#2F4F4F',
  darkturquoise: '#00CED1',
  darkviolet: '#9400D3',
  deeppink: '#FF1493',
  deepskyblue: '#00BFFF',
  dimgray: '#696969',
  dodgerblue: '#1E90FF',
  firebrick: '#B22222',
  floralwhite: '#FFFAF0',
  forestgreen: '#228B22',
  fuchsia: '#FF00FF',
  gainsboro: '#DCDCDC',
  ghostwhite: '#F8F8FF',
  gold: '#FFD700',
  goldenrod: '#DAA520',
  gray: '#808080',
  green: '#008000',
  greenyellow: '#ADFF2F',
  grey: '#808080',
  honeydew: '#F0FFF0',
  hotpink: '#FF69B4',
  indianred: '#CD5C5C',
  indigo: '#4B0082',
  ivory: '#FFFFF0',
  khaki: '#F0E68C',
  lavender: '#E6E6FA',
  lavenderblush: '#FFF0F5',
  lawngreen: '#7CFC00',
  lemonchiffon: '#FFFACD',
  lightblue: '#ADD8E6',
  lightcoral: '#F08080',
  lightcyan: '#E0FFFF',
  lightgray: '#D3D3D3',
  lightgreen: '#90EE90',
  lightpink: '#FFB6C1',
  lightsalmon: '#FFA07A',
  lightseagreen: '#20B2AA',
  lightskyblue: '#87CEFA',
  lightslategray: '#778899',
  lightsteelblue: '#B0C4DE',
  lightyellow: '#FFFFE0',
  lime: '#00FF00',
  limegreen: '#32CD32',
  linen: '#FAF0E6',
  magenta: '#FF00FF',
  maroon: '#800000',
  mediumaquamarine: '#66CDAA',
  mediumblue: '#0000CD',
  mediumorchid: '#BA55D3',
  mediumpurple: '#9370DB',
  mediumseagreen: '#3CB371',
  mediumslateblue: '#7B68EE',
  mediumspringgreen: '#00FA9A',
  mediumturquoise: '#48D1CC',
  mediumvioletred: '#C71585',
  midnightblue: '#191970',
  mintcream: '#F5FFFA',
  mistyrose: '#FFE4E1',
  moccasin: '#FFE4B5',
  navajowhite: '#FFDEAD',
  navy: '#000080',
  oldlace: '#FDF5E6',
  olive: '#808000',
  olivedrab: '#6B8E23',
  orange: '#FFA500',
  orangered: '#FF4500',
  orchid: '#DA70D6',
  palegoldenrod: '#EEE8AA',
  palegreen: '#98FB98',
  paleturquoise: '#AFEEEE',
  palevioletred: '#DB7093',
  papayawhip: '#FFEFD5',
  peachpuff: '#FFDAB9',
  peru: '#CD853F',
  pink: '#FFC0CB',
  plum: '#DDA0DD',
  powderblue: '#B0E0E6',
  purple: '#800080',
  rebeccapurple: '#663399',
  red: '#FF0000',
  rosybrown: '#BC8F8F',
  royalblue: '#4169E1',
  saddlebrown: '#8B4513',
  salmon: '#FA8072',
  sandybrown: '#F4A460',
  seagreen: '#2E8B57',
  seashell: '#FFF5EE',
  sienna: '#A0522D',
  silver: '#C0C0C0',
  skyblue: '#87CEEB',
  slateblue: '#6A5ACD',
  slategray: '#708090',
  snow: '#FFFAFA',
  springgreen: '#00FF7F',
  steelblue: '#4682B4',
  tan: '#D2B48C',
  teal: '#008080',
  thistle: '#D8BFD8',
  tomato: '#FF6347',
  turquoise: '#40E0D0',
  violet: '#EE82EE',
  wheat: '#F5DEB3',
  white: '#FFFFFF',
  whitesmoke: '#F5F5F5',
  yellow: '#FFFF00',
  yellowgreen: '#9ACD32',
};

export interface PresetPalette {
  id: string;
  name: string;
  swatches: readonly string[];
}

export const PRESET_PALETTES: readonly PresetPalette[] = [
  {
    id: 'lavender-dreams',
    name: 'Lavender Dreams',
    swatches: ['#3E2F5B', '#6E58A3', '#9B84CF', '#C9B8EB', '#F3EFFA'],
  },
  {
    id: 'baby-pink',
    name: 'Baby Pink',
    swatches: ['#6B3346', '#B1627B', '#DE92AA', '#F2C4D4', '#FCF2F5'],
  },
  {
    id: 'powder-blue',
    name: 'Powder Blue',
    swatches: ['#2B4C65', '#4E7CA1', '#82AED1', '#BCD7EC', '#EEF5FB'],
  },
  {
    id: 'sage-green',
    name: 'Sage Green',
    swatches: ['#2F4A3B', '#587B64', '#89AA93', '#BDD3C3', '#EFF5F0'],
  },
  {
    id: 'butter-yellow',
    name: 'Butter Yellow',
    swatches: ['#6A531C', '#B38E39', '#DEC16B', '#F5E39F', '#FDF9E7'],
  },
  {
    id: 'vintage-christmas',
    name: 'Vintage Christmas',
    swatches: ['#1F4232', '#8B2635', '#B94A48', '#D7B97A', '#F6EFE2'],
  },
  {
    id: 'pastel-rainbow',
    name: 'Pastel Rainbow',
    swatches: ['#C87992', '#8771BC', '#7EB5D6', '#88C49E', '#F3D678'],
  },
];

export function normalizeColourToHex(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (
    !trimmed ||
    trimmed === 'none' ||
    trimmed === 'transparent' ||
    trimmed === 'currentcolor' ||
    trimmed === 'inherit'
  ) {
    return null;
  }
  if (trimmed.startsWith('url(')) {
    return null;
  }

  // #RGB -> #RRGGBB uppercase
  const hex3 = trimmed.match(/^#([0-9a-f]{3})$/);
  if (hex3) {
    const [r, g, b] = hex3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  // #RRGGBB or #RRGGBBAA -> #RRGGBB uppercase
  const hex6 = trimmed.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (hex6) {
    return `#${hex6[1]}`.toUpperCase();
  }

  // rgb(r, g, b) or rgba(r, g, b, a)
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/,
  );
  if (rgbMatch) {
    const toHex = (n: number) =>
      Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(Number(rgbMatch[1]))}${toHex(Number(rgbMatch[2]))}${toHex(Number(rgbMatch[3]))}`;
  }

  if (NAMED_COLOURS[trimmed]) {
    return NAMED_COLOURS[trimmed];
  }

  return null;
}

const COLOUR_ATTRS = [
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
] as const;

export function extractColoursFromSvgElement(svgEl: SVGSVGElement): ColourToken[] {
  const counts = new Map<string, number>();

  const record = (val: string | null | undefined) => {
    const hex = normalizeColourToHex(val);
    if (hex) {
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  };

  const elements = [svgEl, ...Array.from(svgEl.querySelectorAll('*'))];
  for (const el of elements) {
    for (const attr of COLOUR_ATTRS) {
      record(el.getAttribute(attr));
    }
    const style = el.getAttribute('style');
    if (style) {
      for (const prop of COLOUR_ATTRS) {
        const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
        const m = style.match(re);
        if (m) record(m[1]);
      }
    }
    if (el.tagName.toLowerCase() === 'style' && el.textContent) {
      for (const prop of COLOUR_ATTRS) {
        const re = new RegExp(`${prop}\\s*:\\s*([^;}{]+)`, 'gi');
        let m: RegExpExecArray | null;
        while ((m = re.exec(el.textContent)) !== null) {
          record(m[1]);
        }
      }
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([original, count]) => ({ original, count }));
}

export function extractColoursFromSvgMarkup(svgMarkup: string): ColourToken[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') return [];
  return extractColoursFromSvgElement(root as unknown as SVGSVGElement);
}

/**
 * Relative luminance (0..1) from #RRGGBB for darkest-to-lightest palette ranking.
 */
export function getHexLuminance(hex: string): number {
  const norm = normalizeColourToHex(hex);
  if (!norm) return 0;
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Maps extracted SVG colours to a preset palette by luminance rank
 * (darkest extracted -> darkest swatch, lightest -> lightest).
 */
export function buildLuminanceRankedColourMap(
  extractedHexes: readonly string[],
  paletteSwatches: readonly string[],
): Record<string, string> {
  if (extractedHexes.length === 0 || paletteSwatches.length === 0) return {};

  const sortedSources = [...extractedHexes].sort(
    (a, b) => getHexLuminance(a) - getHexLuminance(b),
  );
  const sortedSwatches = [...paletteSwatches]
    .map((s) => normalizeColourToHex(s) ?? s.toUpperCase())
    .sort((a, b) => getHexLuminance(a) - getHexLuminance(b));

  const map: Record<string, string> = {};
  const n = sortedSources.length;
  const m = sortedSwatches.length;

  for (let i = 0; i < n; i += 1) {
    const idx =
      n === 1 ? Math.floor((m - 1) / 2) : Math.round((i * (m - 1)) / (n - 1));
    map[sortedSources[i]] = sortedSwatches[idx];
  }

  return map;
}

/**
 * Applies colourMap non-destructively to a CLONE of sanitized inner SVG markup
 * without mutating the original source. Preserves opacity and structure.
 */
export function applyColourMapToSvgInnerContent(
  innerContent: string,
  colourMap: Record<string, string>,
): string {
  const entries = Object.entries(colourMap).filter(([orig, next]) => {
    const o = normalizeColourToHex(orig);
    const n = normalizeColourToHex(next);
    return o && n && o !== n;
  });
  if (entries.length === 0) return innerContent;

  const mapLookup = new Map<string, string>(
    entries.map(([k, v]) => [
      normalizeColourToHex(k) ?? k.toUpperCase(),
      normalizeColourToHex(v) ?? v.toUpperCase(),
    ]),
  );

  const parser = new DOMParser();
  const wrapperDoc = parser.parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${innerContent}</svg>`,
    'image/svg+xml',
  );
  const svg = wrapperDoc.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') {
    return innerContent;
  }

  const elements = Array.from(svg.querySelectorAll('*'));
  for (const el of elements) {
    for (const attr of COLOUR_ATTRS) {
      const raw = el.getAttribute(attr);
      const hex = normalizeColourToHex(raw);
      if (hex && mapLookup.has(hex)) {
        el.setAttribute(attr, mapLookup.get(hex)!);
      }
    }

    const style = el.getAttribute('style');
    if (style) {
      let nextStyle = style;
      for (const prop of COLOUR_ATTRS) {
        const re = new RegExp(`((?:^|;)\\s*${prop}\\s*:\\s*)([^;]+)`, 'gi');
        nextStyle = nextStyle.replace(re, (_full, prefix, val) => {
          const hex = normalizeColourToHex(val);
          if (hex && mapLookup.has(hex)) {
            return `${prefix}${mapLookup.get(hex)!}`;
          }
          return `${prefix}${val}`;
        });
      }
      el.setAttribute('style', nextStyle);
    }

    if (el.tagName.toLowerCase() === 'style' && el.textContent) {
      let css = el.textContent;
      for (const prop of COLOUR_ATTRS) {
        const re = new RegExp(`(${prop}\\s*:\\s*)([^;}{]+)`, 'gi');
        css = css.replace(re, (_full, prefix, val) => {
          const hex = normalizeColourToHex(val);
          if (hex && mapLookup.has(hex)) {
            return `${prefix}${mapLookup.get(hex)!}`;
          }
          return `${prefix}${val}`;
        });
      }
      el.textContent = css;
    }
  }

  const serializer = new XMLSerializer();
  return Array.from(svg.childNodes)
    .map((n) => serializer.serializeToString(n))
    .join('');
}

export const PALETTES_STORAGE_KEY = 'patternpress.palettes';
export const PALETTE_MAX_NAME_LENGTH = 30;
export const PALETTE_MIN_COLOURS = 2;
export const PALETTE_MAX_COLOURS = 8;

export interface CustomPalette {
  id: string;
  name: string;
  swatches: string[];
}

/**
 * Strict HEX input normaliser accepting 3 or 6 hex digits with or without leading "#".
 * Returns uppercase #RRGGBB, or null if invalid.
 */
export function normalizeHexInput(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const m3 = trimmed.match(/^#?([0-9a-f]{3})$/i);
  if (m3) {
    const [r, g, b] = m3[1].toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const m6 = trimmed.match(/^#?([0-9a-f]{6})$/i);
  if (m6) {
    return `#${m6[1].toUpperCase()}`;
  }
  return null;
}

export interface PaletteDraftValidation {
  valid: boolean;
  nameError: string | null;
  countError: string | null;
  slotErrors: Record<number, string>;
  normalizedName: string;
  normalizedSwatches: string[];
}

export function validatePaletteDraft(
  name: string,
  draftSwatches: readonly string[],
): PaletteDraftValidation {
  const normalizedName = name.trim();
  let nameError: string | null = null;
  if (!normalizedName) {
    nameError = 'Palette name is required.';
  } else if (normalizedName.length > PALETTE_MAX_NAME_LENGTH) {
    nameError = `Palette name must be ${PALETTE_MAX_NAME_LENGTH} characters or fewer.`;
  }

  let countError: string | null = null;
  if (draftSwatches.length < PALETTE_MIN_COLOURS) {
    countError = `Add at least ${PALETTE_MIN_COLOURS} colours.`;
  } else if (draftSwatches.length > PALETTE_MAX_COLOURS) {
    countError = `Maximum ${PALETTE_MAX_COLOURS} colours allowed.`;
  }

  const slotErrors: Record<number, string> = {};
  const normalizedSwatches: string[] = [];
  draftSwatches.forEach((raw, idx) => {
    const norm = normalizeHexInput(raw);
    if (!norm) {
      slotErrors[idx] = 'Enter a valid HEX like #D85F78';
    } else {
      normalizedSwatches.push(norm);
    }
  });

  const valid =
    !nameError && !countError && Object.keys(slotErrors).length === 0;

  return {
    valid,
    nameError,
    countError,
    slotErrors,
    normalizedName,
    normalizedSwatches,
  };
}

export function nextDefaultPaletteName(existing: readonly CustomPalette[]): string {
  const taken = new Set(existing.map((p) => p.name.toLowerCase()));
  let idx = 1;
  while (taken.has(`my palette ${idx}`)) {
    idx += 1;
  }
  return `My palette ${idx}`.slice(0, PALETTE_MAX_NAME_LENGTH);
}

export function dedupePaletteName(
  desiredName: string,
  existingNames: ReadonlySet<string>,
): string {
  const base = desiredName.trim().slice(0, PALETTE_MAX_NAME_LENGTH) || 'Imported palette';
  if (!existingNames.has(base.toLowerCase())) {
    return base;
  }
  let n = 2;
  while (true) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, Math.max(1, PALETTE_MAX_NAME_LENGTH - suffix.length))}${suffix}`;
    if (!existingNames.has(candidate.toLowerCase())) {
      return candidate;
    }
    n += 1;
  }
}

function makePaletteId(): string {
  return `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeParsedPalette(entry: unknown): CustomPalette | null {
  if (!entry || typeof entry !== 'object') return null;
  const obj = entry as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !Array.isArray(obj.swatches)) return null;
  const name = obj.name.trim().slice(0, PALETTE_MAX_NAME_LENGTH);
  if (!name) return null;
  if (
    obj.swatches.length < PALETTE_MIN_COLOURS ||
    obj.swatches.length > PALETTE_MAX_COLOURS
  ) {
    return null;
  }
  const swatches: string[] = [];
  for (const raw of obj.swatches) {
    if (typeof raw !== 'string') return null;
    const norm = normalizeHexInput(raw);
    if (!norm) return null;
    swatches.push(norm);
  }
  const id =
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : makePaletteId();
  return { id, name, swatches };
}

export function loadCustomPalettes(
  storage?: Pick<Storage, 'getItem'> | null,
): { palettes: CustomPalette[]; storageBlocked: boolean } {
  let target: Pick<Storage, 'getItem'> | null | undefined = storage;
  if (target === undefined) {
    try {
      target = typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return { palettes: [], storageBlocked: true };
    }
  }
  if (!target) {
    return { palettes: [], storageBlocked: false };
  }
  try {
    const raw = target.getItem(PALETTES_STORAGE_KEY);
    if (!raw) return { palettes: [], storageBlocked: false };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { palettes: [], storageBlocked: false };
    const palettes = parsed
      .map(sanitizeParsedPalette)
      .filter((p): p is CustomPalette => p !== null);
    return { palettes, storageBlocked: false };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return { palettes: [], storageBlocked: false };
    }
    return { palettes: [], storageBlocked: true };
  }
}

export function saveCustomPalettes(
  palettes: readonly CustomPalette[],
  storage?: Pick<Storage, 'setItem'> | null,
): { ok: boolean; storageBlocked: boolean } {
  let target: Pick<Storage, 'setItem'> | null | undefined = storage;
  if (target === undefined) {
    try {
      target = typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return { ok: false, storageBlocked: true };
    }
  }
  if (!target) {
    return { ok: false, storageBlocked: true };
  }
  try {
    target.setItem(PALETTES_STORAGE_KEY, JSON.stringify(palettes));
    return { ok: true, storageBlocked: false };
  } catch {
    return { ok: false, storageBlocked: true };
  }
}

export function createCustomPalette(
  name: string,
  swatches: readonly string[],
): CustomPalette {
  const check = validatePaletteDraft(name, swatches);
  if (!check.valid) {
    throw new Error(
      check.nameError ?? check.countError ?? 'Enter a valid HEX like #D85F78',
    );
  }
  return {
    id: makePaletteId(),
    name: check.normalizedName,
    swatches: check.normalizedSwatches,
  };
}

export function duplicateCustomPalette(
  palette: CustomPalette,
  existing: readonly CustomPalette[],
): CustomPalette {
  const taken = new Set(existing.map((p) => p.name.toLowerCase()));
  const base = `${palette.name} copy`.slice(0, PALETTE_MAX_NAME_LENGTH);
  const name = dedupePaletteName(
    taken.has(base.toLowerCase()) ? palette.name : base,
    taken,
  );
  return {
    id: makePaletteId(),
    name,
    swatches: [...palette.swatches],
  };
}

export function exportPalettesToJson(palettes: readonly CustomPalette[]): string {
  return JSON.stringify(
    {
      format: 'patternpress.palettes',
      version: 1,
      palettes: palettes.map((p) => ({
        name: p.name,
        swatches: p.swatches,
      })),
    },
    null,
    2,
  );
}

export function importPalettesFromJson(
  rawJson: string,
  existing: readonly CustomPalette[],
): { imported: CustomPalette[]; merged: CustomPalette[]; error: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      imported: [],
      merged: [...existing],
      error: 'Invalid JSON file. Choose a valid PatternPress palettes JSON file.',
    };
  }

  let list: unknown;
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as Record<string, unknown>).palettes)
  ) {
    list = (parsed as Record<string, unknown>).palettes;
  } else {
    return {
      imported: [],
      merged: [...existing],
      error: 'Malformed palette file: expected a list of palettes.',
    };
  }

  if ((list as unknown[]).length === 0) {
    return {
      imported: [],
      merged: [...existing],
      error: 'The imported file contains no palettes.',
    };
  }

  const taken = new Set(existing.map((p) => p.name.toLowerCase()));
  const imported: CustomPalette[] = [];

  for (const item of list as unknown[]) {
    const clean = sanitizeParsedPalette(item);
    if (!clean) {
      return {
        imported: [],
        merged: [...existing],
        error:
          'Malformed palette entry: each palette requires a name and 2–8 valid HEX colours.',
      };
    }
    const dedupedName = dedupePaletteName(clean.name, taken);
    taken.add(dedupedName.toLowerCase());
    imported.push({
      id: makePaletteId(),
      name: dedupedName,
      swatches: clean.swatches,
    });
  }

  return {
    imported,
    merged: [...existing, ...imported],
    error: null,
  };
}

export function formatPaletteCopyAll(swatches: readonly string[]): string {
  return swatches.map((s) => normalizeHexInput(s) ?? s.toUpperCase()).join(', ');
}

export async function copyTextWithFallback(
  text: string,
  clipboardApi?: { writeText: (val: string) => Promise<void> } | null,
): Promise<boolean> {
  const targetClipboard =
    clipboardApi !== undefined
      ? clipboardApi
      : typeof navigator !== 'undefined'
        ? navigator.clipboard
        : null;

  if (targetClipboard && typeof targetClipboard.writeText === 'function') {
    try {
      await targetClipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand textarea fallback (e.g. iframe blocks Clipboard API)
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.cssText =
    'position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;';
  document.body.appendChild(textarea);

  let ok = false;
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    ok =
      typeof document.execCommand === 'function'
        ? document.execCommand('copy')
        : false;
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

