import { ApiError, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { pluralize } from "@gamestackr/utils";
import { HydrationBoundary } from "@tanstack/react-query";
import { PackageX } from "lucide-react";
import { Link, useParams } from "react-router";
import { api } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { GameGrid } from "@/components/GameGrid";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";
import { StudioExternalLinks } from "@/components/studio/StudioExternalLinks";
import { StudioFamily } from "@/components/studio/StudioFamily";
import { StudioGamesSection } from "@/components/studio/StudioGamesSection";
import { StudioHero } from "@/components/studio/StudioHero";
import { StudioLogoEvolution } from "@/components/studio/StudioLogoEvolution";
import { StudioStatBanner } from "@/components/studio/StudioStatBanner";
import { StudioTimeline } from "@/components/studio/StudioTimeline";
import { prefetchDetail } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildOrganizationSchema } from "@/lib/schemas";
import type { Route } from "./+types/studios.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type CompanyDetail = components["schemas"]["CompanyDetail"];

/** Loader — prefetch le studio au build + déshydrate. */
export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchDetail<CompanyDetail>(queryKeys.companies.detail, "companies", params.slug);

/** Head au build : Organization + BreadcrumbList JSON-LD. */
export function meta({ data }: Route.MetaArgs) {
  const company = data?.data;
  if (!company) {
    return pageMeta({
      title: "Studio introuvable",
      description: "Ce studio n'existe pas ou a été retiré.",
    });
  }
  const canonical = canonicalUrl(`/studios/${company.slug}`);
  return pageMeta({
    title: company.name,
    description: company.description || `${company.name} — fiche studio sur Gamestackr.`,
    canonical,
    ogImage: company.logo_url ?? undefined,
    ogType: "article",
    jsonLd: [
      buildOrganizationSchema(company, canonical),
      buildBreadcrumbList([
        { name: "Accueil", path: "/" },
        { name: "Studios", path: "/studios" },
        { name: company.name, path: `/studios/${company.slug}` },
      ]),
    ],
  });
}

function StudioContent() {
  const { slug } = useParams<{ slug: string }>();
  const {
    data: company,
    isLoading,
    error,
    isRefetchError,
    isFetching,
    refetch,
  } = api.useCompany(slug);

  if (isLoading) {
    return <StudioSkeleton />;
  }

  if (!company) {
    if (slug && !(error instanceof ApiError && error.status === 404)) {
      return (
        <QueryError title="Impossible de charger la fiche du studio" onRetry={refetch} fullHeight />
      );
    }

    return (
      <EmptyState
        icon={PackageX}
        title="Studio introuvable"
        description="Ce studio n'existe pas ou a été retiré."
        action={
          <Link to="/studios" className="action-secondary">
            Voir tous les studios
          </Link>
        }
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    // Niveau intermédiaire "Studios" — cohérent avec Game (Explorer >
    // category) et SEO BreadcrumbList rich snippet plus complet.
    { name: "Studios", path: "/studios" },
    { name: company.name },
  ];

  return (
    <div className="page-shell pb-12">
      {/* Head + JSON-LD (Organization + BreadcrumbList) émis au build via `meta`. */}
      <Breadcrumbs items={breadcrumbs} />
      {isRefetchError && !isFetching && (
        <RetryNotice message="Impossible d’actualiser la fiche du studio." onRetry={refetch} />
      )}

      <div className="space-y-5 wrap-anywhere pt-2 sm:space-y-8 sm:pt-5">
        <StudioHero company={company} />
        <StudioStatBanner company={company} />
        {/* Jeux développés — groupage par décennie + toolbar (sort,
         *  recherche, view-mode, chips). Le composant fetch lui-même
         *  ses jeux via slug+role (lazy par décennie ouverte). */}
        {company.developed_count > 0 ? (
          // biome-ignore lint/a11y/useValidAriaRole: rôle métier du studio
          <StudioGamesSection
            slug={company.slug ?? ""}
            role="DEVELOPER"
            title={`${pluralize(company.developed_count, "Développé")} par ${company.name}`}
            totalCount={company.developed_count}
          />
        ) : null}

        {/* Jeux édités — même UX que développés. */}
        {company.published_count > 0 ? (
          // biome-ignore lint/a11y/useValidAriaRole: rôle métier du studio
          <StudioGamesSection
            slug={company.slug ?? ""}
            role="PUBLISHER"
            title={`${pluralize(company.published_count, "Édité")} par ${company.name}`}
            totalCount={company.published_count}
          />
        ) : null}

        {/* Empty state global : aucun jeu lié au studio. */}
        {company.developed_count === 0 && company.published_count === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucun jeu rattaché"
            description="Ce studio n’a pas encore de jeu référencé dans le catalogue."
            action={
              <Link to="/studios" className="action-secondary">
                Voir tous les studios
              </Link>
            }
          />
        ) : null}

        <StudioLogoEvolution company={company} />
        <StudioTimeline events={company.events} />
        {/* biome-ignore lint/correctness/noChildrenProp: liste des filiales du studio */}
        <StudioFamily parent={company.parent} children={company.children} />
        <StudioExternalLinks links={company.external_links} />
      </div>
    </div>
  );
}

/** Route studio — hydrate le cache du loader puis rend le contenu. */
export default function StudioHubRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <StudioContent key={loaderData?.data?.slug} />
    </HydrationBoundary>
  );
}

function StudioSkeleton() {
  return (
    <div
      className="page-shell pt-6 pb-12"
      role="status"
      aria-label="Chargement de la fiche du studio"
    >
      <Skeleton className="h-6 w-44" />
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-6 sm:gap-6">
        <Skeleton className="size-14 rounded-card sm:row-span-2 sm:size-28 sm:self-start" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <div className="col-span-2 min-w-0 space-y-3 sm:col-span-1">
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-10 w-44 rounded-button" />
        </div>
      </div>
      <Skeleton className="h-24 w-full" />
      {/* Games grid skeleton. */}
      <div className="mt-10">
        <Skeleton className="mb-3 h-7 w-48" />
        <GameGrid>
          {Array.from({ length: 6 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholders
            <Skeleton key={i} className="aspect-[2/3] w-full" />
          ))}
        </GameGrid>
      </div>
    </div>
  );
}
