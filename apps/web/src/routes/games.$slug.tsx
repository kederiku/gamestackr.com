import { ApiError, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { pluralize } from "@gamestackr/utils";
import { HydrationBoundary } from "@tanstack/react-query";
import { PackageX } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router";
import { api } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { Carousel } from "@/components/Carousel";
import { DetailFAQ } from "@/components/DetailFAQ";
import { EmptyState } from "@/components/EmptyState";
import { GameDetailSkeleton } from "@/components/game-detail/GameDetailSkeleton";
import { GameHero } from "@/components/game-detail/GameHero";
import { GameMetaSidebar } from "@/components/game-detail/GameMetaSidebar";
import { type GameSection, GameSectionNav } from "@/components/game-detail/GameSectionNav";
import { MobileMetaAccordion } from "@/components/game-detail/MobileMetaAccordion";
import { SectionDetails } from "@/components/game-detail/SectionDetails";
import { SectionGames } from "@/components/game-detail/SectionGames";
import { SectionPlaylists } from "@/components/game-detail/SectionPlaylists";
import { SectionVersions } from "@/components/game-detail/SectionVersions";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { buildGameFAQ } from "@/lib/gameFaq";
import { catalogNotFound, prefetchDetail } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildFAQPageSchema, buildVideoGameSchema } from "@/lib/schemas";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import type { Route } from "./+types/games.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type GameDetail = components["schemas"]["GameDetail"];

/**
 * Loader — prefetch la fiche jeu PAR REQUÊTE (SSR) puis déshydrate le cache
 * React Query. Passe par `prefetchDetail`/`ssrFetch` comme tous les autres
 * loaders : côté serveur, la requête joint `X-Render-Token` (exemption du
 * throttle anon 60/min) et bénéficie du cache mémoire SSR (TTL 5 min) — crucial
 * sur la page jeu, la plus crawlée. Le composant hydrate via <HydrationBoundary>
 * → `api.useGame(slug)` lit le cache synchronement, le corps est rendu en HTML
 * (lisible des crawlers IA non-JS). Slug inconnu → réponse 404.
 */
export async function loader({ params }: Route.LoaderArgs) {
  // Ce chemin Django fournit les bornes du filtre d'années, jamais une fiche.
  if (params.slug === "year-range") throw catalogNotFound("Jeu introuvable");

  const { data, dehydratedState } = await prefetchDetail<GameDetail>(
    queryKeys.games.detail,
    "games",
    params.slug,
  );
  return { game: data, dehydratedState };
}

/** Head au build : title/description/canonical/OG + JSON-LD VideoGame + fil. */
export function meta({ data }: Route.MetaArgs) {
  const game = data?.game;
  if (!game) {
    return pageMeta({
      title: "Jeu introuvable",
      description: "Ce jeu n'existe pas ou a été retiré du catalogue.",
    });
  }
  const canonical = canonicalUrl(`/games/${game.slug}`);
  const heroImage =
    game.assets?.find((a) => a.type === "HERO")?.image ?? game.assets?.[0]?.image ?? undefined;
  const primaryFranchise = game.franchises?.[0];
  const breadcrumbItems = [
    { name: "Accueil", path: "/" },
    { name: "Catalogue", path: "/browse" },
    ...(primaryFranchise
      ? [{ name: primaryFranchise.name, path: `/franchises/${primaryFranchise.slug}` }]
      : []),
    { name: game.name, path: `/games/${game.slug}` },
  ];
  const faq = buildGameFAQ(game);
  return pageMeta({
    title: game.name,
    description:
      game.description ?? `${game.name} — fiche, plateformes et Let's Play sur Gamestackr.`,
    canonical,
    ogImage: heroImage,
    ogType: "article",
    jsonLd: [
      buildVideoGameSchema(game, canonical),
      buildBreadcrumbList(breadcrumbItems),
      // FAQPage uniquement si on a des Q/R (cohérent avec le bloc visible).
      ...(faq.length > 0 ? [buildFAQPageSchema(faq)] : []),
    ],
  });
}

/**
 * Page détail d'un jeu — fiche complète : hero, méta, Let's Play, versions, détails.
 *
 * WHY : la vraie destination produit de l'app — c'est là qu'on découvre les
 *   playlists YouTube et qu'on explore la franchise. Toutes les sections
 *   sont rendues simultanément (plus de tabs cachés) : SEO + Ctrl+F friendly,
 *   nav par scroll-spy + ancres `#section-<id>`.
 * STRUCTURE :
 *   - Structured data : VideoGame + BreadcrumbList JSON-LD
 *   - Breadcrumbs (insère la franchise principale entre Catalogue et le jeu)
 *   - GameHero (cover + titre + actions principales)
 *   - Mobile : MobileMetaAccordion (méta repliable sous le hero)
 *   - Desktop : grille 2 cols [main + sidebar 300px sticky avec GameMetaSidebar]
 *   - Main : GameSectionNav (sticky scroll-spy) + sections playlists/versions/
 *     details/games dans un ordre dépendant de la catégorie du jeu
 *   - Bloc "Plus de <franchise>" en bas si jeux franchise restants
 * DEPS :
 *   - `api.useGame(slug)` + `api.useGamesByFranchise(franchiseId)`
 *   - `useRecentlyViewed.add` (tracking auto sur load)
 *   - head + JSON-LD via les exports `meta`/`loader` (rendus au build)
 */
function GameDetailContent() {
  const { slug } = useParams<{ slug: string }>();
  const { data: game, isLoading, error, isRefetchError, isFetching, refetch } = api.useGame(slug);

  const primaryFranchise = game?.franchises?.[0];
  const franchiseGames = api.useGamesByFranchise(primaryFranchise?.id);

  // Track "Vous regardiez" : ajoute le jeu courant à l'historique local
  // dès que les données sont chargées. Lecture côté Browse pour afficher
  // la row en haut. Dédoublonné par slug + capé à 10 entries + TTL 7 jours.
  const { add: addRecentlyViewed } = useRecentlyViewed();
  useEffect(() => {
    if (game) addRecentlyViewed(game);
  }, [game, addRecentlyViewed]);

  // Sections rendues simultanément dans le DOM (plus de "tabs" cachés).
  // L'ordre dépend de la catégorie :
  // - COLLECTION : "Jeux inclus" en 1er (focus produit)
  // - DLC / EXPANSION : "Détails" en 1er (l'utilisateur a déjà vu le parent
  //   via le label du hero, il cherche ce qu'ajoute cette extension)
  // - MAIN_GAME / REMAKE : "Playlists" en 1er (valeur unique de l'app)
  //
  // Les sections Playlists / Versions sont filtrées si vides.
  const sections = useMemo<readonly GameSection[]>(() => {
    if (!game) return [];

    const playlists: GameSection = {
      // id reste "playlists" : c'est l'id technique (URL `?tab=playlists`,
      // ancre `#section-playlists`, scroll-spy). Le label seul change pour
      // refléter le wording produit : ces playlists sont des Let's Play.
      id: "playlists",
      label: "Let's Play",
      count: game.playlists_count ?? 0,
    };
    const versions: GameSection = {
      id: "versions",
      label: pluralize(game.releases?.length ?? 0, "Version"),
      count: game.releases?.length ?? 0,
    };
    const details: GameSection = { id: "details", label: "Détails" };
    const games: GameSection = {
      id: "games",
      label: pluralize(game.included_games?.length ?? 0, "Jeu inclus", "Jeux inclus"),
      count: game.included_games?.length ?? 0,
    };

    let ordered: GameSection[];
    if (game.category === "COLLECTION" && (game.included_games?.length ?? 0) > 0) {
      ordered =
        (game.playlists_count ?? 0) > 0
          ? [games, playlists, versions, details]
          : [games, versions, details];
    } else if (game.category === "DLC" || game.category === "EXPANSION") {
      ordered = [details, playlists, versions];
    } else {
      ordered = [playlists, versions, details];
    }
    return ordered.filter((s) => {
      if (s.id === "playlists" || s.id === "versions") {
        return (s.count ?? 0) > 0;
      }
      return true;
    });
  }, [game]);

  if (isLoading) {
    return <GameDetailSkeleton />;
  }

  if (!game) {
    if (slug && !(error instanceof ApiError && error.status === 404)) {
      return (
        <QueryError title="Impossible de charger la fiche du jeu" onRetry={refetch} fullHeight />
      );
    }

    return (
      <EmptyState
        icon={PackageX}
        title="Jeu introuvable"
        description="Ce jeu n'existe pas ou a été retiré du catalogue."
        action={
          <Link to="/browse" className="action-secondary">
            Explorer le catalogue
          </Link>
        }
        fullHeight
      />
    );
  }

  const otherFranchiseGames = (franchiseGames.data?.results ?? []).filter((g) => g.id !== game.id);
  const loadingFranchise = franchiseGames.isLoading && (primaryFranchise?.games_count ?? 0) > 1;
  // FAQ factuelle (date/plateformes/studio/genre/classif) — reflète le FAQPage
  // JSON-LD émis par le `meta`. Fort signal de citation IA.
  const faq = buildGameFAQ(game);

  // Breadcrumbs — on insère la franchise principale entre Explorer et le jeu
  // quand elle existe : maille mieux le SEO (les bots suivent le chemin
  // taxonomy → fiche) et donne du contexte à l'utilisateur.
  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Catalogue", path: "/browse" },
    ...(primaryFranchise
      ? [{ name: primaryFranchise.name, path: `/franchises/${primaryFranchise.slug}` }]
      : []),
    { name: game.name },
  ];

  // navSections : au moins "Détails" présente toujours, donc narrow ici.
  const navSections = sections as readonly [GameSection, ...GameSection[]];

  // Teaser mobile : 3 méta clés affichées sous le label "Détails du jeu" de
  // l'accordion fermé pour signaler ce qu'il y a derrière sans avoir à
  // déplier. Année · 1er studio · N plateformes (déduites des releases).
  const mobileTeaserParts: string[] = [];
  if (game.first_release_year) mobileTeaserParts.push(String(game.first_release_year));
  const firstStudio = game.companies?.find((c) => c.role === "DEVELOPER")?.company.name;
  if (firstStudio) mobileTeaserParts.push(firstStudio);
  const uniquePlatformCount = new Set(
    (game.releases ?? []).map((r) => r.platform?.id).filter((id): id is number => id != null),
  ).size;
  if (uniquePlatformCount > 0) {
    mobileTeaserParts.push(
      `${uniquePlatformCount} ${pluralize(uniquePlatformCount, "plateforme")}`,
    );
  }
  const mobileTeaser = mobileTeaserParts.join(" · ");

  return (
    <div className="pb-12">
      {/* Head + JSON-LD (VideoGame + BreadcrumbList) sont émis AU BUILD via le
          `meta` export ci-dessus — plus de StructuredData/useDocumentMeta client. */}
      <div className="page-shell">
        <Breadcrumbs items={breadcrumbs} />
        {isRefetchError && !isFetching && (
          <RetryNotice message="Impossible d’actualiser la fiche du jeu." onRetry={refetch} />
        )}
        <GameHero game={game} />
      </div>

      {/* Mobile : accordion meta placé entre le hero et la nav. Sur desktop,
       * la même donnée vit dans <aside className="hidden lg:block"> ci-dessous
       * (la sidebar méta sticky). On rend les deux blocs en parallèle plutôt
       * qu'en conditional render — plus simple à raisonner. */}
      <div className="page-shell mt-4 lg:hidden">
        <MobileMetaAccordion teaser={mobileTeaser || undefined}>
          <GameMetaSidebar game={game} />
        </MobileMetaAccordion>
      </div>

      {/* Grille 2 colonnes desktop (≥1024px) : main 1fr + sidebar 300px.
       * À 1024px : ~628px main content (lisible). À 1280px+ : ~884px (bien).
       * Mobile : single column (la sidebar desktop est masquée, l'accordion
       * mobile ci-dessus prend le relais). */}
      <div className="page-shell mt-2 lg:mt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
        <div className="min-w-0">
          <GameSectionNav sections={navSections} />

          <div className="mt-4">
            {navSections.map((s, i) => (
              <section
                key={s.id}
                id={`section-${s.id}`}
                tabIndex={-1}
                aria-labelledby={`section-${s.id}-title`}
                className="scroll-mt-3 wrap-anywhere"
              >
                <h2 id={`section-${s.id}-title`} className="h-display-lg mb-4">
                  {s.label}
                  {s.count !== undefined ? (
                    <span className="ml-2 font-sans font-medium text-base text-text-dim tabular-nums tracking-normal">
                      ({s.count})
                    </span>
                  ) : null}
                </h2>
                {s.id === "games" ? <SectionGames game={game} /> : null}
                {s.id === "playlists" ? <SectionPlaylists gameId={game.id} /> : null}
                {s.id === "versions" ? <SectionVersions game={game} /> : null}
                {s.id === "details" ? <SectionDetails game={game} /> : null}
                {i < navSections.length - 1 ? <hr className="my-9 border-bg-divider" /> : null}
              </section>
            ))}
          </div>

          {/* FAQ factuelle — contenu « answer-engine » prérendu (cf. FAQPage JSON-LD). */}
          <DetailFAQ id="faq-title" items={faq} />
        </div>

        <aside
          aria-label="Métadonnées du jeu"
          className="hidden lg:block lg:self-start lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
        >
          <GameMetaSidebar game={game} />
        </aside>
      </div>

      {primaryFranchise &&
      (otherFranchiseGames.length > 0 || franchiseGames.isError || loadingFranchise) ? (
        <section className="mx-auto mt-12 max-w-[1680px]">
          <h2 className="page-shell h-display-lg mb-4">Plus de {primaryFranchise.name}</h2>
          {franchiseGames.isError && !franchiseGames.isFetching && (
            <RetryNotice
              message="Impossible de charger les autres jeux de la franchise."
              onRetry={franchiseGames.refetch}
            />
          )}
          {loadingFranchise ? (
            <div role="status" aria-label="Chargement des autres jeux de la franchise">
              <Carousel games={[]} isLoading />
            </div>
          ) : otherFranchiseGames.length > 0 ? (
            <Carousel games={otherFranchiseGames} />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

/**
 * Route fiche jeu — enveloppe le contenu dans <HydrationBoundary> avec l'état
 * déshydraté du loader, pour que `api.useGame(slug)` lise le cache au build (rendu
 * du corps en HTML statique) et hydrate sans refetch côté client.
 */
export default function GameDetailRoute({ loaderData }: Route.ComponentProps) {
  // `loaderData?` : au build/nav le loader a tourné (cache hydraté) ; en test
  // monté sans loader, undefined → HydrationBoundary no-op et useGame fetche.
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <GameDetailContent />
    </HydrationBoundary>
  );
}
