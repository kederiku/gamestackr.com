import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { PackageOpen, ServerCrash } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { HomeRow } from "@/components/HomeRow";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { HomeHero } from "@/components/home/HomeHero";
import { RecentGames } from "@/components/home/RecentGames";
import { TrendingRow } from "@/components/home/TrendingRow";
import { SkeletonCard } from "@/components/Skeleton";
import { useHomeStore } from "@/home/store";
import { prefetchHome } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildOrganizationSiteSchema, buildWebSiteSchema } from "@/lib/schemas";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";
import type { Route } from "./+types/home";

export function meta() {
  return pageMeta({
    title: "Accueil",
    description:
      "Découvre les Let's Play de creators YouTube sur des centaines de jeux : RPG, action, indé, classiques...",
    canonical: canonicalUrl("/"),
    jsonLd: [buildWebSiteSchema(), buildOrganizationSiteSchema()],
  });
}

/**
 * Loader — prefetch du hero featured (jeux récents + détail du 1ᵉʳ jeu) →
 * contenu réel + liens internes dans le HTML SSR (le crawler ne reçoit plus un
 * skeleton vide). Cf. `prefetchHome`. Les rows éditoriales (shuffle Zustand)
 * restent client.
 */
export const loader = () => prefetchHome();

export default function HomeRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <HomeContent />
    </HydrationBoundary>
  );
}

function HomeContent() {
  // 3 sources pour diversifier les rows : tags + genres + franchises.
  // Le store mélange et limite (cf. MAX_*_ROWS) pour éviter de saturer la
  // queue avec un seul type. Les 3 endpoints sont indépendants et cachés
  // longtemps (catalog stale time), donc 3 requêtes parallèles light.
  const { data: tags, isError: isTagsError } = api.useTags();
  const { data: genres, isError: isGenresError } = api.useGenres();
  const { data: franchises, isError: isFranchisesError } = api.useFranchises();
  // Creators éligibles (≥ 15 playlists visibles) — alimentent les rangs
  // creator interleavés dans la queue. Si vide (catalogue jeune ou seed
  // minimal), aucun rang creator n'est inséré, pas de plantage.
  const { data: creators, isError: isCreatorsError } = api.useEligibleCreators(15);
  // Si une des 4 sources échoue, sa `data` reste undefined → la queue ne se
  // génère jamais et la home reste bloquée sur le skeleton à vie. On bascule
  // donc sur un état d'erreur explicite plutôt qu'un loading infini.
  const hasSourceError = isTagsError || isGenresError || isFranchisesError || isCreatorsError;
  const rowOrder = useHomeStore((s) => s.rowOrder);
  const visibleCount = useHomeStore((s) => s.visibleCount);
  const generate = useHomeStore((s) => s.generate);
  const loadMore = useHomeStore((s) => s.loadMore);

  // Génère la queue dès que les 4 listes sont chargées (on tolère certaines
  // vides : un fresh seed peut ne pas avoir de franchises ni de creators
  // éligibles).
  useEffect(() => {
    if (!rowOrder && tags && genres && franchises && creators) {
      generate({ tags, genres, franchises, creators });
    }
  }, [rowOrder, tags, genres, franchises, creators, generate]);

  // Hook centralisé : callback ref qui s'attache pile au mount/unmount du
  // DOM node, évite la fenêtre de timing du sentinel rendu conditionnellement.
  const sentinelRef = useInfiniteScroll(loadMore);

  const visibleRows = rowOrder?.slice(0, visibleCount) ?? [];

  return (
    <div className="mx-auto max-w-[1680px] pb-8">
      <div className="page-shell mb-7 pt-4 sm:mb-9 sm:pt-6">
        <HomeHero />
      </div>
      <ContinueWatching />
      <TrendingRow />
      <RecentGames />
      <div>
        {hasSourceError ? (
          // Une des sources de taxonomies a échoué (réseau / 5xx). Sans ce
          // garde-fou, sa `data` resterait undefined et la queue ne se
          // génèrerait jamais → skeleton infini. On affiche une erreur
          // explicite avec une action de rechargement.
          <EmptyState
            icon={ServerCrash}
            title="Erreur de chargement"
            description="Impossible de charger la page d'accueil pour l'instant. Vérifie ta connexion et réessaie."
            action={
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="action-primary"
              >
                Réessayer
              </button>
            }
          />
        ) : rowOrder === null ? (
          <HomeSkeleton />
        ) : rowOrder.length === 0 ? (
          // Empty state : aucune row à afficher (catalogue sans tag/genre/
          // franchise utilisable). Cas marginal — fresh seed sans data ou
          // erreur API silencieuse.
          <EmptyState
            icon={PackageOpen}
            title="Catalogue en cours de chargement"
            description="Aucune catégorie à afficher pour l'instant. Reviens dans un instant ou explore le catalogue complet."
            action={
              <Link to="/browse" className="action-primary">
                Explorer le catalogue
              </Link>
            }
          />
        ) : (
          <>
            {visibleRows.map((row, idx) => (
              <HomeRow key={row.key} row={row} featured={idx === 0} />
            ))}
            {/* role="status" + aria-live : annonce aux screen readers quand
                le sentinel est visible et déclenche le chargement de plus de
                rows. Hauteur 1px purement technique (pas de contenu visuel). */}
            <div
              ref={sentinelRef}
              role="status"
              aria-live="polite"
              aria-label="Chargement de nouvelles rangées"
              className="h-1"
            />
          </>
        )}
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div>
      {[0, 1, 2].map((i) => (
        <section key={i} className="mb-7">
          <div className="mb-3 px-4 sm:px-6 lg:px-8">
            <div className="h-5 w-40 animate-pulse rounded bg-bg-chip" />
          </div>
          <div className="flex gap-3 overflow-hidden px-4 sm:gap-4 sm:px-6 lg:px-8">
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <SkeletonCard key={j} className="w-[140px] shrink-0 sm:w-[160px]" />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
