import { NumberField } from './NumberField';

interface AngleFieldProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (angle: number) => void;
}

export function AngleField({
  id,
  label,
  value,
  min = 0,
  max = 180,
  step = 1,
  disabled = false,
  onChange,
}: AngleFieldProps) {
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
          {disabled && (
            <span className="ml-1.5 text-[10px] font-normal text-ink-muted/75">
              (Custom angle only)
            </span>
          )}
        </label>
        <NumberField
          ariaLabel={`${label} degrees`}
          value={value}
          min={min}
          max={max}
          step={step}
          unit="°"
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
