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

/**
 * Champ de recherche client-side standard des pages d'index taxonomies.
 *
 * WHY : pattern identique à 100% entre `StudiosIndexPage` et
 *   `FranchisesIndexPage` (~80 chars de classes Tailwind dupliquées par
 *   appel). Extrait ici pour qu'une 3e page d'index (genres / tags /
 *   platforms si on y vient un jour) hérite directement du même style
 *   et que le tuning du look-and-feel se fasse à un seul endroit.
 *
 *   Volontairement minimaliste — pas de debounce ni d'icône clear, c'est
 *   à la page parente de gérer (les pages utilisent `useTaxonomyIndexFilter`,
 *   qui s'appuie déjà sur `useDeferredValue` côté React).
 * STRUCTURE :
 *   - `max-w-md` wrapper relatif
 *   - Lucide `Search` size=14, absolument positionné
 *   - `<input type="search">` h-11 rounded-pill style DS
 * DEPS : `Search` lucide, `ICON_SIZE` (scale partagée).
 */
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
        className="h-11 w-full rounded-pill border border-white/[0.06] bg-white/[0.03] pr-4 pl-10 text-[14px] text-text placeholder:text-text-dim transition-[border-color,background-color] hover:border-white/10 hover:bg-white/[0.05] focus-visible:border-accent-to/40 focus-visible:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/20"
      />
    </div>
  );
}
