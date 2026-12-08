interface ToggleFieldProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleField({
  id,
  label,
  checked,
  onChange,
}: ToggleFieldProps) {
  return (
    <label
      htmlFor={id}
      className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none"
    >
      <span className="text-xs font-medium text-ink">{label}</span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded border-border-soft accent-lavender cursor-pointer"
      />
    </label>
  );
}
