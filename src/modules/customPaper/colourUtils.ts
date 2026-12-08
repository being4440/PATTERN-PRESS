export interface BackgroundPreset {
  name: string;
  hex: string;
}

export const BACKGROUND_PRESETS: readonly BackgroundPreset[] = [
  { name: 'Pink', hex: '#F4C2D0' },
  { name: 'Lavender', hex: '#DDD2F2' },
  { name: 'Blue', hex: '#C8E0F4' },
  { name: 'Green', hex: '#CBE5D0' },
  { name: 'Yellow', hex: '#F9ECC2' },
  { name: 'Orange', hex: '#FAD3B4' },
  { name: 'Peach', hex: '#FBE0D4' },
  { name: 'Neutral', hex: '#FAF7F2' },
];

export interface HsvColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
}

/**
 * Strict HEX normaliser accepting 3 or 6 hex digits with or without leading "#".
 * Returns uppercase #RRGGBB, or null when invalid.
 */
export function normalizeHexStrict(raw: string | null | undefined): string | null {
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

export function hexToHsv(hex: string): HsvColor {
  const norm = normalizeHexStrict(hex) ?? '#FFFFFF';
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) {
      h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    } else if (max === g) {
      h = ((b - r) / d + 2) * 60;
    } else {
      h = ((r - g) / d + 4) * 60;
    }
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;

  return {
    h: Math.round(h),
    s: Math.round(s),
    v: Math.round(v),
  };
}

export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const val = Math.max(0, Math.min(100, v)) / 100;

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hue < 60) {
    rp = c;
    gp = x;
  } else if (hue < 120) {
    rp = x;
    gp = c;
  } else if (hue < 180) {
    gp = c;
    bp = x;
  } else if (hue < 240) {
    gp = x;
    bp = c;
  } else if (hue < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(rp)}${toHex(gp)}${toHex(bp)}`;
}

export async function copyHexToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for iframe environments where Clipboard API is restricted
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

export function tintHex(hex: string, amount = 0.4): string {
  const norm = normalizeHexStrict(hex) ?? '#8771BC';
  const t = Math.max(0, Math.min(1, amount));
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  const mix = (c: number) =>
    Math.round(c + (255 - c) * t)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

export function shadeHex(hex: string, amount = 0.25): string {
  const norm = normalizeHexStrict(hex) ?? '#8771BC';
  const t = Math.max(0, Math.min(1, amount));
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  const mix = (c: number) =>
    Math.round(c * (1 - t))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

export function getRelativeLuminance(hex: string): number {
  const norm = normalizeHexStrict(hex) ?? '#FFFFFF';
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function hasLowContrast(fgHex: string, bgHex: string): boolean {
  return getContrastRatio(fgHex, bgHex) < 1.8;
}

