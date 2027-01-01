import { Search } from "lucide-react";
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
  return (
    <div className={cn("relative w-full max-w-md", className)}>
      <Search
        size={ICON_SIZE.sm}
        strokeWidth={2}
        aria-hidden="true"
        className="-translate-y-1/2 absolute top-1/2 left-3.5 text-text-dim"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="field-control h-11 pl-10"
      />
    </div>
  );
}
