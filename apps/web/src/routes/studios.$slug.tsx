import { motion, useReducedMotion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useMemo } from "react";
import { useParams } from "react-router";
import {
  useCompany,
  useCompanyDevelopedGames,
  useCompanyPublishedGames,
} from "@/api/queries";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { StructuredData } from "@/components/StructuredData";
import { StudioExternalLinks } from "@/components/studio/StudioExternalLinks";
import { StudioFamily } from "@/components/studio/StudioFamily";
import { StudioGamesSection } from "@/components/studio/StudioGamesSection";
import { StudioHero } from "@/components/studio/StudioHero";
import { StudioLogoEvolution } from "@/components/studio/StudioLogoEvolution";
import { StudioStatBanner } from "@/components/studio/StudioStatBanner";
import { StudioTimeline } from "@/components/studio/StudioTimeline";
import { buildBreadcrumbList, buildOrganizationSchema } from "@/lib/schemas";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/** /studios/<slug> est l'URL publique. Backend appelle ça `Company` (modèle
 * unique pour développeurs ET éditeurs), mais "studio" parle plus aux users.
 *
 * Page éditoriale Wikipedia / Letterboxd-Director : hero (logo + pays +
 * dates + statut) → timeline d'événements → famille (parent + filiales) →
 * jeux développés + édités (sections distinctes, scroll infini) → liens
 * externes. Pour les studios non-flagships (qui n'ont pas encore reçu
 * d'enrichissement éditorial), les sections vides ne se rendent pas —
 * la page tombe gracieusement sur "hero minimal + liste de jeux". */
export default function StudioHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: company, isLoading, isError } = useCompany(slug);
  const reduceMotion = useReducedMotion();

  const developed = useCompanyDevelopedGames(slug);
  const published = useCompanyPublishedGames(slug);

  const developedGames = useMemo(
    () => developed.data?.pages.flatMap((p) => p.results) ?? [],
    [developed.data],
  );
  const publishedGames = useMemo(
    () => published.data?.pages.flatMap((p) => p.results) ?? [],
    [published.data],
  );

  useDocumentMeta({
    title: company?.name,
    description: company
      ? company.description ||
        `${company.name} — fiche studio sur gamestackr.`
      : undefined,
    ogImage: company?.logo_url ?? undefined,
    ogType: "article",
  });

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

  const canonicalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/studios/${company.slug}`
      : `/studios/${company.slug}`;

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    // Niveau intermédiaire "Studios" — cohérent avec Game (Explorer >
    // category) et SEO BreadcrumbList rich snippet plus complet.
    { name: "Studios", path: "/studios" },
    { name: company.name },
  ];

  return (
    <main className="pb-12">
      <StructuredData data={buildOrganizationSchema(company, canonicalUrl)} />
      <StructuredData
        data={buildBreadcrumbList(
          breadcrumbs.map((b) => ({
            name: b.name,
            path: b.path ?? `/studios/${company.slug}`,
          })),
        )}
      />
      <Breadcrumbs items={breadcrumbs} />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
        transition={reduceMotion ? undefined : { duration: 0.3, ease: "easeOut" }}
        className="mx-auto max-w-5xl px-4 pt-4 sm:px-6 lg:px-8"
      >
        <StudioHero company={company} />

        {/* Banner stats compact — signal de richesse immédiat. Rendu
         *  uniquement si au moins une stat est > 0 (graceful empty). */}
        <section className="mt-6">
          <StudioStatBanner company={company} />
        </section>

        {/* Description courte sous le hero (prose 65ch). Optionnelle. */}
        {company.description ? (
          <section className="mt-10 max-w-prose text-text leading-relaxed">
            <p>{company.description}</p>
          </section>
        ) : null}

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
          <StudioFamily parent={company.parent} children={company.children} />
        </section>

        {/* Jeux développés — scroll infini. */}
        {company.developed_count > 0 ? (
          <section className="mt-10">
            <StudioGamesSection
              title={`Développés par ${company.name}`}
              totalCount={company.developed_count}
              games={developedGames}
              hasNextPage={Boolean(developed.hasNextPage)}
              isFetchingNextPage={developed.isFetchingNextPage}
              onLoadMore={developed.fetchNextPage}
            />
          </section>
        ) : null}

        {/* Jeux édités — scroll infini. */}
        {company.published_count > 0 ? (
          <section className="mt-10">
            <StudioGamesSection
              title={`Édités par ${company.name}`}
              totalCount={company.published_count}
              games={publishedGames}
              hasNextPage={Boolean(published.hasNextPage)}
              isFetchingNextPage={published.isFetchingNextPage}
              onLoadMore={published.fetchNextPage}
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
      </motion.div>
    </main>
  );
}

function StudioSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-12 sm:px-6 lg:px-8">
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
