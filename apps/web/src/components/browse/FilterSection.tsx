import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FilterSectionProps {
  title: string;
  /** Ex: 3 → affiche "(3)" en gris à côté du titre. 0 = pas de compteur. */
  selectedCount?: number;
  /** Par défaut ouvert quand au moins un filtre est actif sur la section. */
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Section collapsible du FilterSidebar/FilterSheet. Pattern uniforme :
 *  un `<details>` natif + chevron animé. Le titre "(N)" indique la sélection
 *  active sur cette section sans avoir à déplier. */
export function FilterSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  return (
    <details
      open={defaultOpen}
      className="group border-bg-divider/40 border-b last:border-b-0 [&[open]>summary>svg]:rotate-180"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-3 transition-colors hover:bg-bg-chip/40">
        <span className="flex items-center gap-2">
          <span className="font-medium text-sm text-text">{title}</span>
          {selectedCount > 0 ? (
            <span
              className={cn(
                "rounded-pill bg-accent-muted/40 px-1.5 py-0.5 font-semibold text-accent-to text-xs",
              )}
            >
              {selectedCount}
            </span>
          ) : null}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="text-text-muted transition-transform"
          aria-hidden="true"
        />
      </summary>
      <div className="pt-1 pb-3">{children}</div>
    </details>
  );
}
