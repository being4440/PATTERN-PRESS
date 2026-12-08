import { NumberField } from './NumberField';

interface SliderFieldProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function SliderField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  disabled = false,
  onChange,
}: SliderFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className={`text-xs font-medium ${
            disabled ? 'text-ink-muted/60' : 'text-ink-muted'
          }`}
        >
          {label}
        </label>
        <NumberField
          ariaLabel={`${label} value`}
          value={value}
          min={min}
          max={max}
          step={step}
          unit={unit}
          disabled={disabled}
          onChange={onChange}
        />
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  );
}
