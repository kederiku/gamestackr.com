import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { PackageX } from "lucide-react";
import { useParams } from "react-router";
import { api } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { GameGrid } from "@/components/GameGrid";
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
  const { data: company, isLoading, isError } = api.useCompany(slug);

  if (isLoading) {
    return <StudioSkeleton />;
  }

  if (isError || !company) {
    return (
      <EmptyState
        icon={PackageX}
        title="Studio introuvable"
        description="Ce studio n'existe pas ou a été retiré."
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
            title={`Développés par ${company.name}`}
            totalCount={company.developed_count}
          />
        ) : null}

        {/* Jeux édités — même UX que développés. */}
        {company.published_count > 0 ? (
          // biome-ignore lint/a11y/useValidAriaRole: rôle métier du studio
          <StudioGamesSection
            slug={company.slug ?? ""}
            role="PUBLISHER"
            title={`Édités par ${company.name}`}
            totalCount={company.published_count}
          />
        ) : null}

        {/* Empty state global : aucun jeu lié au studio. */}
        {company.developed_count === 0 && company.published_count === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucun jeu rattaché"
            description="Ce studio n'a pas encore de jeu référencé dans le catalogue."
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
      <StudioContent />
    </HydrationBoundary>
  );
}

function StudioSkeleton() {
  return (
    <div className="page-shell pt-6 pb-12">
      {/* Hero skeleton : logo carré + bloc texte. Anti-CLS. */}
      <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-start">
        <Skeleton className="size-[120px] shrink-0 rounded-2xl" />
        <div className="min-w-0 max-w-full flex-1 space-y-3">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-10 w-44 rounded-button" />
        </div>
      </div>

      {/* Timeline skeleton : 3 events. */}
      <div className="mt-10 space-y-4">
        <Skeleton className="h-7 w-32" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>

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
