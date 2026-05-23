import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Champ de recherche contrôlé — input + icône search + bouton clear.
 *
 * WHY : composant minimal pour les zones de recherche locale (filtres
 *   FilterSidebar par catégorie, sous-listes type "chercher un studio dans
 *   ce groupe"). Centralise le style + les a11y basics qu'on a tendance à
 *   oublier dans des inputs custom :
 *   - `aria-label` injecté depuis le placeholder (un placeholder seul N'EST
 *     PAS annoncé par les SR comme un label de champ — différence cruciale)
 *   - `type="search"` pour activer le clear natif Webkit + bonne IME mobile
 *   - Escape vide le champ (raccourci attendu sur les search bars)
 *   NOTE : pas utilisé par la barre de recherche globale du header — cf.
 *   `GlobalSearch` qui a une UX bien plus riche (modal, multi-section,
 *   keyboard nav, recherches récentes).
 * STRUCTURE :
 *   - Wrapper rounded bg-elevated + icône Search à gauche
 *   - Input transparent + Enter (blur), Escape (clear)
 *   - Bouton X cliquable quand `value` non vide
 * USAGE : `<SearchBar value={q} onChange={setQ} placeholder="Chercher un genre" />`.
 * DEPS : `cn`, icônes Lucide `Search` + `X`.
 */
export function SearchBar({
  value,
  onChange,
  placeholder = "Rechercher",
  className,
}: SearchBarProps) {
  return (
    <div className={cn("flex h-12 items-center rounded-xl bg-bg-elevated px-4", className)}>
      <Search size={18} className="text-text-muted" strokeWidth={2} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") onChange("");
        }}
        placeholder={placeholder}
        // aria-label explicite : un placeholder seul n'est pas annoncé
        // par les screen readers comme un label de champ.
        aria-label={placeholder}
        className="ml-2 flex-1 bg-transparent text-base text-text outline-none placeholder:text-text-dim"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="ml-2 p-1 text-text-muted hover:text-text"
          aria-label="Effacer"
        >
          <X size={16} strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}
