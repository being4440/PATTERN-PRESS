import { useEffect, useState } from 'react';

export interface NumberFieldProps {
  id?: string;
  ariaLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  validateRaw?: (raw: string) => {
    valid: boolean;
    value: number | null;
    error: string | null;
  };
  onChange: (value: number) => void;
  className?: string;
  inputClassName?: string;
}

function formatNumberDisplay(val: number, step = 1): string {
  if (!Number.isFinite(val)) return '0';
  if (step < 1) {
    const decimals = Math.min(2, String(step).split('.')[1]?.length ?? 2);
    return Number(val.toFixed(decimals)).toString();
  }
  return String(Math.round(val * 100) / 100);
}

/**
 * Reusable numeric input using local string state so users can clear & type freely.
 * Commits when numeric & within [min, max]; reverts on blur if invalid.
 */
export function NumberField({
  id,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  unit,
  disabled = false,
  validateRaw,
  onChange,
  className = '',
  inputClassName = '',
}: NumberFieldProps) {
  const [text, setText] = useState(() => formatNumberDisplay(value, step));
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!focused) {
      setText(formatNumberDisplay(value, step));
      setError(null);
    }
  }, [value, step, focused]);

  const validateAndCommit = (raw: string): boolean => {
    if (validateRaw) {
      const res = validateRaw(raw);
      if (!res.valid || res.value === null) {
        return false;
      }
      setError(null);
      onChange(res.value);
      return true;
    }

    const trimmed = raw.trim();
    if (
      trimmed === '' ||
      trimmed === '-' ||
      trimmed === '.' ||
      !/^-?\d+(\.\d+)?$/.test(trimmed)
    ) {
      return false;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      return false;
    }
    setError(null);
    onChange(parsed);
    return true;
  };

  const getErrorMessage = (raw: string): string => {
    if (validateRaw) {
      return validateRaw(raw).error ?? `Enter ${min}–${max}`;
    }
    return `Enter ${min}–${max}`;
  };

  return (
    <div className={`flex flex-col ${className}`}>
      <div className="inline-flex items-center rounded-lg border border-border-soft bg-paper focus-within:border-lavender overflow-hidden">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel}
          disabled={disabled}
          value={text}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            if (raw.trim() === '') {
              setError(getErrorMessage(raw));
              return;
            }
            const ok = validateAndCommit(raw);
            if (!ok) {
              setError(getErrorMessage(raw));
            }
          }}
          onBlur={() => {
            setFocused(false);
            if (!validateAndCommit(text)) {
              setText(formatNumberDisplay(value, step));
              setError(null);
            }
          }}
          className={`w-14 px-2 py-1 text-xs font-mono tabular-nums text-right bg-transparent text-ink focus:outline-none disabled:opacity-45 ${inputClassName}`}
        />
        {unit && (
          <span className="pr-2 text-[11px] font-mono text-ink-muted select-none">
            {unit}
          </span>
        )}
      </div>
      {error && (
        <span className="text-[10px] text-rose-deep mt-0.5 text-right leading-tight">
          {error}
        </span>
      )}
    </div>
  );
}
