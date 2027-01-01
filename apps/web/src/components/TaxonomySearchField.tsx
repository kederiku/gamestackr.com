import { Search, X } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

interface TaxonomySearchFieldProps {
  /** Valeur courante (contrôlé). */
  value: string;
  /** Callback de changement. */
  onChange: (value: string) => void;
  /** Placeholder affiché tant que l'input est vide. */
  placeholder: string;
  /** Label accessible — annoncé par les lecteurs d'écran (ex: "Rechercher
   *  un studio", "Rechercher une franchise"). */
  ariaLabel: string;
  /** Classes additionnelles pour le wrapper externe — utile pour étendre
   *  ou contraindre la largeur selon le contexte d'usage (sticky bar
   *  vs hero standalone). */
  className?: string;
}

export function TaxonomySearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
}: TaxonomySearchFieldProps) {
  const field = useRef<HTMLInputElement>(null);
  function clearSearch() {
    onChange("");
    field.current?.focus();
  }

  return (
    <div className={cn("relative w-full min-w-0 max-w-md", className)}>
      <Search
        size={ICON_SIZE.lg}
        strokeWidth={2}
        aria-hidden="true"
        className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3.5 text-text-dim"
      />
      <input
        ref={field}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value && !event.nativeEvent.isComposing) {
            event.preventDefault();
            clearSearch();
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="field-control h-11 pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid size-11 place-items-center rounded-button text-text-muted hover:text-accent"
          aria-label="Effacer la recherche"
          onClick={clearSearch}
        >
          <X size={ICON_SIZE.lg} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
