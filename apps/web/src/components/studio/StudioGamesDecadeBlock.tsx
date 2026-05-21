import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import {
  useCompanyDevelopedGames,
  useCompanyPublishedGames,
} from "@/api/queries";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { GameCardList } from "@/components/browse/GameCardList";
import { cn } from "@/lib/cn";
import { StudioGameCardGrid } from "./StudioGameCardGrid";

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
 *   - Sentinel IntersectionObserver interne pour la pagination DRF
 *   - Loader pendant fetchNextPage + message "Faire défiler pour charger plus"
 * DEPS :
 *   - Props : `slug`, `role`, `decade`, `count`, `ordering`, `search`,
 *     `isOpen`, `onToggle`, `viewMode`
 *   - `useCompanyDevelopedGames` / `useCompanyPublishedGames` (TanStack)
 *   - Sous-composants : `StudioGameCardGrid`, `GameCardList` (depuis browse/)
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
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Le hook fetch dès qu'il est `enabled`. On ne le veut actif que si la
  // section est ouverte (sinon on déclencherait N requêtes au mount pour
  // toutes les décennies fermées). Trick : passer un slug undefined quand
  // collapsed → `enabled: Boolean(slug)` empêche le fetch.
  const developed = useCompanyDevelopedGames(
    isOpen && role === "DEVELOPER" ? slug : undefined,
    { decade, ordering, q: search || undefined },
  );
  const published = useCompanyPublishedGames(
    isOpen && role === "PUBLISHER" ? slug : undefined,
    { decade, ordering, q: search || undefined },
  );
  const query = role === "DEVELOPER" ? developed : published;

  const games = useMemo(
    () => query.data?.pages.flatMap((p) => p.results) ?? [],
    [query.data],
  );

  // Sentinel IntersectionObserver → fetchNextPage automatique. Ne s'active
  // que si la section est ouverte ET qu'il y a une next page ET qu'on
  // n'est pas déjà en train de fetcher.
  useEffect(() => {
    if (!isOpen || !query.hasNextPage || query.isFetchingNextPage) return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) query.fetchNextPage();
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen, query.hasNextPage, query.isFetchingNextPage, query.fetchNextPage]);

  return (
    <section
      className={cn(
        "group/decade rounded-card border transition-[border-color,background-color] duration-200",
        isOpen
          ? "border-accent-to/20 bg-bg-card"
          : "border-white/[0.05] bg-bg-card/70 hover:border-white/10 hover:bg-bg-card",
      )}
    >
      {/* Header collapsible. Chevron rotate 0→90° à l'ouverture. Le bouton
       *  prend toute la largeur pour augmenter la cible click. */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={`decade-${decade}-${role}`}
        className="flex w-full cursor-pointer items-center gap-3 rounded-card px-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/40 sm:px-5"
      >
        <motion.span
          animate={{ rotate: isOpen ? 90 : 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
          className={cn(
            "shrink-0 transition-colors",
            isOpen
              ? "text-accent-to"
              : "text-text-muted group-hover/decade:text-text",
          )}
        >
          <ChevronRight size={18} strokeWidth={2.25} aria-hidden="true" />
        </motion.span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display font-semibold text-[16px] text-text -tracking-[0.015em]">
            Années {decade}{" "}
            <span className="ml-1.5 font-mono font-normal text-[12px] text-text-dim tabular-nums tracking-normal">
              ({count})
            </span>
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-text-dim tabular-nums tracking-[0.04em]">
            {decade}–{decade + 9}
          </p>
        </div>
      </button>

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
            <div className="border-white/[0.04] border-t p-4 sm:p-5">
              {query.isLoading ? (
                <div className="flex items-center justify-center py-6 text-text-muted">
                  <Loader2 size={16} className="mr-2 animate-spin" aria-hidden="true" />
                  Chargement…
                </div>
              ) : games.length === 0 ? (
                <p className="py-4 text-center text-sm text-text-muted">
                  {search
                    ? `Aucun jeu ne correspond à « ${search} » dans cette décennie.`
                    : "Aucun jeu dans cette décennie."}
                </p>
              ) : viewMode === "grid" ? (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
                  {games.map((g) => (
                    <StudioGameCardGrid
                      key={g.id}
                      slug={g.slug ?? ""}
                      name={g.name}
                      assets={g.assets}
                      year={g.first_release_year}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {games.map((g) => (
                    <GameCardList key={g.id} game={g} />
                  ))}
                </div>
              )}

              {/* Sentinel scroll infini interne. Affiche un loader pendant
               *  fetchNextPage. */}
              {query.hasNextPage ? (
                <div
                  ref={sentinelRef}
                  className={cn(
                    "mt-4 flex items-center justify-center py-3 text-text-muted text-sm",
                  )}
                  aria-live="polite"
                >
                  {query.isFetchingNextPage ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                      Chargement…
                    </span>
                  ) : (
                    <span className="text-text-dim text-xs">
                      Faire défiler pour charger plus
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
