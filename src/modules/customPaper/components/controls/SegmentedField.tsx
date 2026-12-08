import { ControlOption } from '../../types';

interface SegmentedFieldProps {
  label: string;
  value: string;
  options: ControlOption[];
  onChange: (value: string) => void;
}

export function SegmentedField({
  label,
  value,
  options,
  onChange,
}: SegmentedFieldProps) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-ink-muted">{label}</span>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors text-center ${
                active
                  ? 'bg-lavender-soft border-lavender text-lavender-deep'
                  : 'bg-cream/70 border-border-soft text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
