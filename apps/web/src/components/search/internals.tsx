/**
 * Helpers internes de `GlobalSearch` — composants utilitaires partagés.
 *
 * WHY : extraction des 4 composants utilitaires utilisés par les sections
 *   du modal (EmptyState + Results + footer). Évite les imports croisés
 *   et regroupe les petits composants qui n'ont pas leur propre identité
 *   produit. Tous sont exports nommés pour permettre l'import sélectif.
 * COMPOSANTS :
 *   - `SectionWrapper` : header section "Recherches récentes / Jeux / etc."
 *   - `InitialBadge` : badge initiale + gradient pour items sans visuel
 *   - `KbdHint` : pill kbd + label pour le footer ("↑↓ Naviguer", etc.)
 *   - `GlobalSearchNoResults` : empty state quand search non-vide → 0 match
 *   - `GlobalSearchError` : feedback quand un endpoint de recherche échoue
 * DEPS : `cn`, `Library` icon comme typeof (référence générique LucideIcon),
 *   `TriangleAlert` pour le no-results, `ServerCrash` pour l'erreur réseau.
 */

import { type Library, ServerCrash, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface SectionWrapperProps {
  title: string;
  icon: typeof Library;
  count?: number;
  children: ReactNode;
}

export function SectionWrapper({ title, icon: Icon, count, children }: SectionWrapperProps) {
  return (
    <div className="border-bg-divider/40 border-b last:border-b-0">
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
        <Icon size={12} strokeWidth={2.25} aria-hidden="true" className="text-accent-to/70" />
        <h3 className="font-semibold text-[10px] text-text-muted uppercase tracking-[0.12em]">
          {title}
          {count != null ? (
            <span className="ml-1.5 font-normal text-text-dim tabular-nums">({count})</span>
          ) : null}
        </h3>
      </div>
      <div className="pb-1.5">{children}</div>
    </div>
  );
}

interface InitialBadgeProps {
  name: string;
  kind: string;
}

/**
 * Petit badge initiale + gradient pour les items sans visuel propre.
 *
 * WHY : Studios sans logo / Créateurs sans avatar / Franchises (qui n'ont
 *   jamais de visuel) ont besoin d'une représentation visuelle dans les
 *   résultats. Initiale majuscule sur fond gradient distinctif. Couleur du
 *   gradient varie par kind pour un signal visuel discret du type d'entité
 *   ("ah ça c'est un studio, ça un créateur") — cohérent avec le DS.
 */
export function InitialBadge({ name, kind }: InitialBadgeProps) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  // Couleurs sémantiques par type — restent dans la palette accent du DS.
  const gradient =
    kind === "company"
      ? "from-violet-500/80 to-indigo-600/80"
      : kind === "creator"
        ? "from-rose-500/80 to-orange-600/80"
        : kind === "franchise"
          ? "from-emerald-500/80 to-teal-600/80"
          : "from-accent-from to-accent-to";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br font-bold text-white text-xs ring-1 ring-white/10",
        gradient,
      )}
    >
      {initial}
    </div>
  );
}

interface KbdHintProps {
  keys: string[];
  label: string;
}

/**
 * Pill kbd + label utilisée dans le footer du modal GlobalSearch.
 *
 * WHY : signal les raccourcis clavier disponibles ("↑↓ Naviguer", "↵ Ouvrir",
 *   "Esc Fermer") pour les utilisateurs power. Style cohérent avec le badge
 *   "⌘K" du trigger button. Hidden sur mobile (pas de clavier physique).
 */
export function KbdHint({ keys, label }: KbdHintProps) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k) => (
        <kbd
          key={k}
          className="inline-flex h-4 min-w-4 items-center justify-center rounded-sm border border-bg-divider/60 bg-bg-chip px-1 font-medium font-mono text-[9px] text-text-muted"
        >
          {k}
        </kbd>
      ))}
      <span className="text-text-dim">{label}</span>
    </span>
  );
}

/**
 * Empty state du modal quand `isSearching && !hasAnyResult` — query non-vide
 * mais aucun résultat dans aucune des 4 sections.
 */
export function GlobalSearchNoResults({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-bg-chip/60 ring-1 ring-bg-divider/40">
        <TriangleAlert size={20} className="text-text-dim" strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-sm text-text">Aucun résultat</p>
        <p className="text-text-muted text-xs">
          Pour <span className="font-medium italic text-text">« {query} »</span> — essaie avec
          d'autres mots-clés.
        </p>
      </div>
    </div>
  );
}

/**
 * État d'erreur du modal quand au moins un endpoint de recherche échoue
 * (réseau / 5xx). Sans ce feedback, le corps du modal resterait entièrement
 * vide (ni résultats, ni no-results), laissant l'utilisateur sans repère.
 */
export function GlobalSearchError() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-bg-chip/60 ring-1 ring-bg-divider/40">
        <ServerCrash size={20} className="text-text-dim" strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-sm text-text">Erreur de chargement</p>
        <p className="text-text-muted text-xs">
          La recherche est momentanément indisponible. Vérifie ta connexion et réessaie.
        </p>
      </div>
    </div>
  );
}
