import { useEffect, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { normalizeHexStrict } from '../../colourUtils';

interface ColourFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

export function ColourField({ id, label, value, onChange }: ColourFieldProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());
  const [focused, setFocused] = useState(false);
  const [hexError, setHexError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!focused) {
      setHexDraft(value.toUpperCase());
      setHexError(null);
    }
  }, [value, focused]);

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [popoverOpen]);

  return (
    <div ref={wrapperRef} className="space-y-1.5 relative">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-ink-muted"
      >
        {label}
      </label>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPopoverOpen((o) => !o)}
          aria-label={`Open colour picker for ${label}`}
          style={{ backgroundColor: value }}
          className="w-8 h-8 rounded-lg border border-black/15 shadow-2xs shrink-0 cursor-pointer hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-lavender"
        />

        <input
          id={id}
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
              setHexDraft(value.toUpperCase());
              setHexError(null);
            }
          }}
          placeholder="#8771BC"
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
        />
      </div>

      {hexError && (
        <p className="text-[11px] text-rose-deep">{hexError}</p>
      )}

      {popoverOpen && (
        <div className="z-30 mt-1 p-2.5 rounded-xl border border-border-soft bg-paper shadow-xl">
          <HexColorPicker
            color={value}
            onChange={(next) => onChange(next.toUpperCase())}
            className="!w-full !h-36"
          />
        </div>
      )}
    </div>
  );
}
