import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import {
  BACKGROUND_PRESETS,
  copyHexToClipboard,
  hexToHsv,
  hsvToHex,
  normalizeHexStrict,
} from '../../colourUtils';

interface BackgroundColourSectionProps {
  value: string;
  onChange: (hex: string) => void;
}

export function BackgroundColourSection({
  value,
  onChange,
}: BackgroundColourSectionProps) {
  const normalizedValue = normalizeHexStrict(value) ?? '#FAF7F2';
  const [hexDraft, setHexDraft] = useState(normalizedValue);
  const [focused, setFocused] = useState(false);
  const [hexError, setHexError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(normalizedValue));
  const copyTimerRef = useRef<number | null>(null);

  // Sync HEX field & HSV from store only when not focused in the text input
  useEffect(() => {
    if (!focused) {
      setHexDraft(normalizedValue);
      setHexError(null);
    }
    const nextHsv = hexToHsv(normalizedValue);
    setHsv((prev) => ({
      // Preserve hue when saturation or value drops to 0 so dragging sliders doesn't snap Hue to 0
      h: nextHsv.s === 0 || nextHsv.v === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v,
    }));
  }, [normalizedValue, focused]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const commitHsv = (nextH: number, nextS: number, nextV: number) => {
    setHsv({ h: nextH, s: nextS, v: nextV });
    const hex = hsvToHex(nextH, nextS, nextV);
    onChange(hex);
  };

  const handleCopyHex = async () => {
    await copyHexToClipboard(normalizedValue);
    setCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-3.5">
      {/* react-colorful HexColorPicker */}
      <div className="rounded-xl overflow-hidden border border-border-soft p-2 bg-cream/40">
        <HexColorPicker
          color={normalizedValue}
          onChange={(next) => onChange(next.toUpperCase())}
          className="!w-full !h-36"
        />
      </div>

      {/* Hue, Saturation & Brightness (HSB/HSV) sliders */}
      <div className="space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="bg-hue" className="font-medium text-ink-muted">
              Hue
            </label>
            <span className="font-mono tabular-nums text-ink">{hsv.h}°</span>
          </div>
          <input
            id="bg-hue"
            type="range"
            min={0}
            max={360}
            value={hsv.h}
            onChange={(e) => commitHsv(Number(e.target.value), hsv.s, hsv.v)}
            className="w-full cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="bg-sat" className="font-medium text-ink-muted">
              Saturation
            </label>
            <span className="font-mono tabular-nums text-ink">{hsv.s}%</span>
          </div>
          <input
            id="bg-sat"
            type="range"
            min={0}
            max={100}
            value={hsv.s}
            onChange={(e) => commitHsv(hsv.h, Number(e.target.value), hsv.v)}
            className="w-full cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="bg-val" className="font-medium text-ink-muted">
              Brightness
            </label>
            <span className="font-mono tabular-nums text-ink">{hsv.v}%</span>
          </div>
          <input
            id="bg-val"
            type="range"
            min={0}
            max={100}
            value={hsv.v}
            onChange={(e) => commitHsv(hsv.h, hsv.s, Number(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>
      </div>

      {/* HEX input (local string state) + Copy HEX */}
      <div className="space-y-1">
        <label
          htmlFor="bg-hex-input"
          className="block text-xs font-medium text-ink-muted"
        >
          HEX colour
        </label>
        <div className="flex items-center gap-2">
          <span
            style={{ backgroundColor: normalizedValue }}
            className="w-7 h-7 rounded-lg border border-black/15 shrink-0"
            aria-hidden="true"
          />
          <input
            id="bg-hex-input"
            type="text"
            value={hexDraft}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              const raw = e.target.value;
              setHexDraft(raw);
              const norm = normalizeHexStrict(raw);
              if (norm) {
                setHexError(null);
                onChange(norm);
              } else if (raw.trim() !== '') {
                setHexError('Enter a valid HEX like #F4C2D0');
              } else {
                setHexError(null);
              }
            }}
            onBlur={() => {
              setFocused(false);
              const norm = normalizeHexStrict(hexDraft);
              if (norm) {
                setHexDraft(norm);
                setHexError(null);
                onChange(norm);
              } else {
                setHexDraft(normalizedValue);
                setHexError(null);
              }
            }}
            placeholder="#F4C2D0"
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
          />
          <button
            type="button"
            onClick={() => void handleCopyHex()}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors shrink-0 ${
              copied
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-paper border-border-soft text-ink hover:bg-lavender-soft hover:text-lavender-deep'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3 h-3" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                Copy HEX
              </>
            )}
          </button>
        </div>
        {hexError && <p className="text-[11px] text-rose-deep">{hexError}</p>}
      </div>

      {/* Quick Presets as round swatches with names */}
      <div className="space-y-1.5 pt-1 border-t border-border-soft">
        <span className="block text-xs font-medium text-ink-muted">
          Quick presets
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {BACKGROUND_PRESETS.map((preset) => {
            const active = normalizedValue === preset.hex;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setHexError(null);
                  setHexDraft(preset.hex);
                  onChange(preset.hex);
                }}
                title={`${preset.name} (${preset.hex})`}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-colors ${
                  active
                    ? 'border-lavender bg-lavender-soft/60'
                    : 'border-border-soft bg-cream/50 hover:bg-cream'
                }`}
              >
                <span
                  style={{ backgroundColor: preset.hex }}
                  className="w-6 h-6 rounded-full border border-black/15 shadow-2xs"
                />
                <span className="text-[10px] font-medium text-ink truncate w-full text-center">
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
