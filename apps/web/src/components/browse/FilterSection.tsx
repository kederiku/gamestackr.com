import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";

interface FilterSectionProps {
  title: string;
  /** Ex: 3 → affiche "(3)" en gris à côté du titre. 0 = pas de compteur. */
  selectedCount?: number;
  /** Par défaut ouvert quand au moins un filtre est actif sur la section. */
  defaultOpen?: boolean;
  children: ReactNode;
}

export function FilterSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  // Décocher la dernière case ne doit pas refermer la section qui a le focus.
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group border-bg-divider border-b last:border-b-0"
    >
      {/* Le piège de focus du panneau mobile repère les éléments avec tabindex. */}
      <summary
        tabIndex={0}
        className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-2 py-3 transition-colors hover:bg-bg-chip/40"
      >
        <span className="flex items-center gap-2">
          <span className="font-medium text-sm text-text">{title}</span>
          {selectedCount > 0 ? (
            <span className="rounded-button bg-accent-muted px-2 py-0.5 font-semibold text-accent text-xs">
              {selectedCount}
            </span>
          ) : null}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="disclosure-icon text-text-muted group-open:text-accent"
          aria-hidden="true"
        />
      </summary>
      <div className="popover-in pt-1 pb-3">{children}</div>
    </details>
  );
}
