import { hasSlug } from "@gamestackr/api-client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, Loader2 } from "lucide-react";
import { useMemo } from "react";
import { api } from "@/api/queries";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { GameResults } from "@/components/GameResults";
import { LoadMore, RetryNotice } from "@/components/LoadMore";
import { cn } from "@/lib/cn";

type Role = "DEVELOPER" | "PUBLISHER";

interface StudioGamesDecadeBlockProps {
  slug: string;
  role: Role;
  /** Décennie (1990, 2000, 2010, 2020…). */
  decade: number;
  /** Total connu (du compteur games-decades). Affiché dans le header
   *  même avant fetch. */
  count: number;
  /** Params serveur appliqués (sort + recherche). Inclus dans la
   *  queryKey du hook → re-fetch sur changement. */
  ordering: string;
  search: string;
  /** Section dépliée ou non. State hoisté côté parent (persistance). */
  isOpen: boolean;
  onToggle: () => void;
  viewMode: BrowseViewMode;
}

/**
 * Bloc d'une décennie — header collapsible + lazy fetch des jeux.
 *
 * WHY : pour les studios à long historique (Nintendo, EA, Square), grouper
 *   les jeux par décennie + collapse rend la lecture digérable. Lazy fetch
 *   (slug `undefined` si fermé → `enabled: false`) évite N requêtes au mount.
 * STRUCTURE :
 *   - Header button (aria-expanded, aria-controls) avec chevron rotatif
 *   - AnimatePresence sur le content (height auto + opacity)
 *   - Grille ou liste selon `viewMode` parent
 *   - Pagination par LoadMore avec relance manuelle après erreur
 * DEPS :
 *   - Props : `slug`, `role`, `decade`, `count`, `ordering`, `search`,
 *     `isOpen`, `onToggle`, `viewMode`
 *   - `useCompanyDevelopedGames` / `useCompanyPublishedGames` (TanStack)
 *   - Sous-composants : `GameResults`
 */
export function StudioGamesDecadeBlock({
  slug,
  role,
  decade,
  count,
  ordering,
  search,
  isOpen,
  onToggle,
  viewMode,
}: StudioGamesDecadeBlockProps) {
  const reduceMotion = useReducedMotion();

  // Le hook fetch dès qu'il est `enabled`. On ne le veut actif que si la
  // section est ouverte (sinon on déclencherait N requêtes au mount pour
  // toutes les décennies fermées). Trick : passer un slug undefined quand
  // collapsed → `enabled: Boolean(slug)` empêche le fetch.
  const developed = api.useCompanyDevelopedGames(
    isOpen && role === "DEVELOPER" ? slug : undefined,
    {
      decade,
      ordering,
      q: search || undefined,
    },
  );
  const published = api.useCompanyPublishedGames(
    isOpen && role === "PUBLISHER" ? slug : undefined,
    {
      decade,
      ordering,
      q: search || undefined,
    },
  );
  const query = role === "DEVELOPER" ? developed : published;

  const games = useMemo(
    () => query.data?.pages.flatMap((p) => p.results).filter(hasSlug) ?? [],
    [query.data],
  );

  return (
    <section className="group/decade rounded-card border border-bg-divider bg-bg-elevated">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={`decade-${decade}-${role}`}
          className="flex w-full flex-wrap items-center gap-2 rounded-card p-3 text-left hover:bg-bg-chip sm:gap-3 sm:p-4"
        >
          <motion.span
            animate={{ rotate: isOpen ? 90 : 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
            className={cn(
              "shrink-0 transition-colors",
              isOpen ? "text-accent" : "text-text-muted group-hover/decade:text-text",
            )}
          >
            <ChevronRight size={18} strokeWidth={2.25} aria-hidden="true" />
          </motion.span>
          <span className="font-semibold">Années {decade}</span>
          <span className="text-meta">({count})</span>
          <span className="text-meta ml-auto">
            {decade}–{decade + 9}
          </span>
        </button>
      </h3>

      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.div
            key="content"
            id={`decade-${decade}-${role}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.22,
              ease: [0.32, 0.72, 0, 1],
            }}
            className="overflow-hidden"
          >
            <div className="border-bg-divider border-t p-3 sm:p-5">
              {query.isLoading ? (
                <div className="flex items-center justify-center py-6 text-text-muted">
                  <Loader2 size={16} className="mr-2 animate-spin" aria-hidden="true" />
                  Chargement…
                </div>
              ) : query.isError && !query.data ? (
                <RetryNotice
                  message="Impossible de charger les jeux de cette décennie."
                  onRetry={query.refetch}
                />
              ) : games.length === 0 ? (
                <p className="py-4 text-center text-sm text-text-muted">
                  {search
                    ? `Aucun jeu ne correspond à « ${search} » dans cette décennie.`
                    : "Aucun jeu dans cette décennie."}
                </p>
              ) : (
                <GameResults games={games} viewMode={viewMode} />
              )}

              {isOpen && query.hasNextPage && (
                <LoadMore
                  items="jeux"
                  loading={query.isFetchingNextPage}
                  failed={query.isFetchNextPageError}
                  onLoadMore={() => void query.fetchNextPage({ cancelRefetch: false })}
                />
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
