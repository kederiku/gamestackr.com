import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useParams } from "react-router";
import { api } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { StudioExternalLinks } from "@/components/studio/StudioExternalLinks";
import { StudioFamily } from "@/components/studio/StudioFamily";
import { StudioGamesSection } from "@/components/studio/StudioGamesSection";
import { StudioHero } from "@/components/studio/StudioHero";
import { StudioLogoEvolution } from "@/components/studio/StudioLogoEvolution";
import { StudioStatBanner } from "@/components/studio/StudioStatBanner";
import { StudioTimeline } from "@/components/studio/StudioTimeline";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { prefetchDetail } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildOrganizationSchema } from "@/lib/schemas";
import type { Route } from "./+types/studios.$slug";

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

/**
 * Page studio (hub par slug) — fiche éditoriale d'un développeur/éditeur.
 *
 * WHY : `/studios/<slug>` est l'URL publique. Backend l'appelle `Company`
 *   (modèle unique dev + publisher), mais "studio" parle plus aux users.
 *   Page éditoriale Wikipedia / Letterboxd-Director — graceful empty :
 *   pour les studios non-enrichis, les sections vides se retirent et la
 *   page tombe sur "hero minimal + liste de jeux".
 * STRUCTURE :
 *   - StructuredData : Organization + BreadcrumbList JSON-LD
 *   - StudioHero (logo + pays + dates + statut)
 *   - StudioStatBanner (signal de richesse compact)
 *   - Description courte (si présente)
 *   - StudioLogoEvolution (frise des versions de logo)
 *   - StudioTimeline (events, si présents)
 *   - StudioFamily (parent + filiales, si présents)
 *   - StudioGamesSection x2 (DEVELOPER + PUBLISHER, sections distinctes)
 *   - StudioExternalLinks (si présents)
 * DEPS : `api.useCompany(slug)` + `useReducedMotion`.
 */
function StudioContent() {
  const { slug } = useParams<{ slug: string }>();
  const { data: company, isLoading, isError } = api.useCompany(slug);
  const reduceMotion = useReducedMotion();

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
    <main className="pb-12">
      {/* Head + JSON-LD (Organization + BreadcrumbList) émis au build via `meta`. */}
      <Breadcrumbs items={breadcrumbs} />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
        transition={reduceMotion ? undefined : { duration: 0.3, ease: "easeOut" }}
        className="mx-auto max-w-[1680px] px-4 pt-4 sm:px-6 lg:px-8"
      >
        <StudioHero company={company} />

        {/* Stats inline (4 chiffres + labels) sous le hero, séparées par
         *  un border-t. Signal de richesse immédiat. Rendu uniquement si
         *  au moins une stat est > 0 (graceful empty). Note : description
         *  est désormais intégrée au StudioHero — plus de section séparée. */}
        <section className="mt-10">
          <StudioStatBanner company={company} />
        </section>

        {/* Frise visuelle des versions de logo. Rendu uniquement si
         *  logo_history non vide OU logo_url courant existe (composant
         *  gère le graceful empty). */}
        <section className="mt-10">
          <StudioLogoEvolution company={company} />
        </section>

        {/* Timeline éditoriale (si events). */}
        {company.events.length > 0 ? (
          <section className="mt-10">
            <StudioTimeline events={company.events} />
          </section>
        ) : null}

        {/* Famille de studios (si parent OU children). */}
        <section className="mt-10">
          {/* biome-ignore lint/correctness/noChildrenProp: `children` est un prop nommé custom de StudioFamily (liste d'enfants studios), pas le slot JSX */}
          <StudioFamily parent={company.parent} children={company.children} />
        </section>

        {/* Jeux développés — groupage par décennie + toolbar (sort,
         *  recherche, view-mode, chips). Le composant fetch lui-même
         *  ses jeux via slug+role (lazy par décennie ouverte). */}
        {company.developed_count > 0 ? (
          <section className="mt-10">
            {/* biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML */}
            <StudioGamesSection
              slug={company.slug ?? ""}
              role="DEVELOPER"
              title={`Développés par ${company.name}`}
              totalCount={company.developed_count}
            />
          </section>
        ) : null}

        {/* Jeux édités — même UX que développés. */}
        {company.published_count > 0 ? (
          <section className="mt-10">
            {/* biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML */}
            <StudioGamesSection
              slug={company.slug ?? ""}
              role="PUBLISHER"
              title={`Édités par ${company.name}`}
              totalCount={company.published_count}
            />
          </section>
        ) : null}

        {/* Empty state global : aucun jeu lié au studio. */}
        {company.developed_count === 0 && company.published_count === 0 ? (
          <section className="mt-10">
            <EmptyState
              icon={PackageX}
              title="Aucun jeu rattaché"
              description="Ce studio n'a pas encore de jeu référencé dans le catalogue."
            />
          </section>
        ) : null}

        {/* Liens externes. */}
        {company.external_links.length > 0 ? (
          <section className="mt-10">
            <StudioExternalLinks links={company.external_links} />
          </section>
        ) : null}

        {/* Signalement d'erreur — discret en fin de fiche. */}
        <div className="mt-10">
          <ReportTrigger target={{ kind: "company", id: company.id, label: company.name }} />
        </div>
      </motion.div>
    </main>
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
    <div className="mx-auto max-w-[1680px] px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      {/* Hero skeleton : logo carré + bloc texte. Anti-CLS. */}
      <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-start">
        <Skeleton className="size-[120px] shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-4 w-80" />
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
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
          {Array.from({ length: 6 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholders
            <Skeleton key={i} className="aspect-[2/3] w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
