import { ChevronDown, HelpCircle } from 'lucide-react';
import { ReactNode, useState } from 'react';

interface CollapsibleSectionProps {
  title: string;
  subtitle?: string;
  helpText?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function CollapsibleSection({
  title,
  subtitle,
  helpText,
  defaultOpen = false,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [showHelp, setShowHelp] = useState(false);

  return (
    <section className="border-b border-border-soft last:border-b-0">
      <div className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-cream/60 transition-colors">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex-1 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-lavender rounded-md"
        >
          <h2 className="font-display text-sm font-semibold text-ink truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-ink-muted truncate mt-0.5">{subtitle}</p>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {helpText && (
            <div className="relative">
              <button
                type="button"
                aria-label={`Help for ${title}`}
                title={helpText}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHelp((prev) => !prev);
                }}
                onBlur={() => setShowHelp(false)}
                className="p-1 rounded-md text-ink-muted hover:text-lavender-deep hover:bg-lavender-soft/60 transition-colors focus-visible:outline-2 focus-visible:outline-lavender"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              {showHelp && (
                <div
                  role="tooltip"
                  className="absolute right-0 top-full mt-1 z-30 w-56 rounded-xl border border-border-soft bg-paper p-2.5 text-[11px] text-ink shadow-lg leading-relaxed"
                >
                  {helpText}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
            className="p-1 rounded-md text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-lavender"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${
                open ? 'rotate-180 text-lavender-deep' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {open && <div className="px-4 pb-4 pt-1 space-y-3.5">{children}</div>}
    </section>
  );
}
