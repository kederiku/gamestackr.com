import { ApiError, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { PackageX } from "lucide-react";
import { Link, type ShouldRevalidateFunction, useParams } from "react-router";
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

/** Seul le slug détermine la fiche. Les filtres interrogent le catalogue côté client. */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  if (
    !formMethod &&
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search
  ) {
    return false;
  }
  return defaultShouldRevalidate;
};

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

  const officialLink = company.external_links.find((link) => link.kind === "OFFICIAL");
  const otherLinks = company.external_links.filter((link) => link !== officialLink);
  const hasRelatedInfo = Boolean(company.parent || company.children.length || otherLinks.length);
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

      <div className="space-y-6 wrap-anywhere sm:space-y-8">
        <StudioHero company={company} />
        <StudioGamesSection
          key={company.slug}
          slug={company.slug ?? ""}
          developedCount={company.developed_count}
          publishedCount={company.published_count}
        />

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
        {(company.events.length > 0 || hasRelatedInfo) && (
          <div className="grid items-start gap-8 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,26rem),1fr))] lg:gap-12">
            <StudioTimeline events={company.events} />
            {hasRelatedInfo && (
              <div className="min-w-0 space-y-8">
                {/* biome-ignore lint/correctness/noChildrenProp: liste des filiales du studio */}
                <StudioFamily parent={company.parent} children={company.children} />
                <StudioExternalLinks links={otherLinks} />
              </div>
            )}
          </div>
        )}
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
      <Skeleton className="my-6 h-56 w-full rounded-modal sm:h-64" />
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
