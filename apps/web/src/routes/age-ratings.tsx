import type { AgeRating } from "@gamestackr/api-client";
import { PackageX, ShieldAlert } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { useAgeRatings } from "@/api/queries";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const SITE_URL = "https://gamestackr.com";

interface OrganizationGroup {
  organization: string;
  ratings: AgeRating[];
}

/**
 * Page d'index des classifications d'âge — groupées par organisme.
 *
 * WHY : layout custom plutôt qu'A-Z plat. Un utilisateur cherche "les jeux
 *   PEGI 18" et veut voir tous les ratings PEGI ensemble, pas un PEGI 12
 *   entre un ESRB E10+ et un USK 6. Tri intra-bucket : numérique quand
 *   possible (PEGI 3 → 7 → 12 → 16 → 18), sinon alpha (ESRB E, E10+, T, M, AO).
 * STRUCTURE :
 *   - StructuredData : CollectionPage + ItemList + BreadcrumbList JSON-LD
 *   - Header (h1 + count + nb organismes)
 *   - Sections par organisme + grille de RatingCard (avec image PEGI/ESRB
 *     officielle quand disponible)
 * DEPS : `useAgeRatings()` (TanStack Query, cache long).
 */
export default function AgeRatingsIndexRoute() {
  const { data: ratings, isLoading, isError } = useAgeRatings();

  const groups = useMemo<OrganizationGroup[]>(() => {
    if (!ratings) return [];

    const buckets = new Map<string, AgeRating[]>();
    for (const r of ratings) {
      // `organization` est un objet nested {id, code, name, slug} —
      // on group par code (PEGI/ESRB/USK/CERO) pour rester compact.
      const orgCode = r.organization.code;
      if (!buckets.has(orgCode)) buckets.set(orgCode, []);
      buckets.get(orgCode)?.push(r);
    }

    // Tri intra-bucket : code numérique en priorité (PEGI 3, 7, 12, 16, 18 ;
    // USK 0, 6, 12, 16, 18). Si pas un nombre, fallback alpha sur le code.
    for (const list of buckets.values()) {
      list.sort((a, b) => {
        const na = Number.parseInt(a.code, 10);
        const nb = Number.parseInt(b.code, 10);
        const aIsNum = Number.isFinite(na);
        const bIsNum = Number.isFinite(nb);
        if (aIsNum && bIsNum) return na - nb;
        if (aIsNum) return -1;
        if (bIsNum) return 1;
        return a.code.localeCompare(b.code, "fr");
      });
    }

    return [...buckets.entries()]
      .map(([organization, list]) => ({ organization, ratings: list }))
      .sort((a, b) => a.organization.localeCompare(b.organization, "fr"));
  }, [ratings]);

  const total = ratings?.length ?? 0;
  const description =
    "Toutes les classifications d'âge des jeux, regroupées par organisme.";
  const canonicalUrl = `${SITE_URL}/age-ratings`;

  useDocumentMeta({
    title: "Classifications",
    description,
    canonicalUrl,
  });

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Classifications" },
  ];

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError) {
    return (
      <EmptyState
        icon={PackageX}
        title="Erreur de chargement"
        description="Impossible de charger les classifications."
        fullHeight
      />
    );
  }

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Classifications",
    description,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: total,
      itemListElement: groups.flatMap((g) =>
        g.ratings.map((r) => ({
          "@type": "ListItem",
          name: r.label,
          url: `${SITE_URL}/age-ratings/${r.slug}`,
        })),
      ),
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: b.name,
      item: b.path ? `${SITE_URL}${b.path}` : canonicalUrl,
    })),
  };

  return (
    <div className="pb-12">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      <header className="mx-auto max-w-[1680px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="font-bold text-3xl text-text sm:text-4xl">Classifications</h1>
        <p className="mt-2 text-sm text-text-muted">{description}</p>
        <p className="mt-1 text-text-dim text-xs">
          {total} classification{total > 1 ? "s" : ""} · {groups.length} organisme
          {groups.length > 1 ? "s" : ""}
        </p>
      </header>

      <section className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
        {groups.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucune classification"
            description="Aucune classification n'est encore référencée."
          />
        ) : (
          <div className="space-y-10">
            {groups.map((group) => (
              <OrganizationSection key={group.organization} group={group} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function OrganizationSection({ group }: { group: OrganizationGroup }) {
  return (
    <section aria-labelledby={`organization-${group.organization}`}>
      <header className="mb-4 flex items-baseline gap-2">
        <h2
          id={`organization-${group.organization}`}
          className="font-bold text-2xl text-text"
        >
          {group.organization}
        </h2>
        <span className="text-text-dim text-xs">
          {group.ratings.length} rating{group.ratings.length > 1 ? "s" : ""}
        </span>
      </header>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {group.ratings.map((r) => (
          <li key={r.id}>
            <RatingCard rating={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function RatingCard({ rating }: { rating: AgeRating }) {
  return (
    <Link
      to={`/age-ratings/${rating.slug}`}
      className="group flex items-center gap-3 rounded-xl bg-bg-elevated/50 p-3.5 ring-1 ring-bg-divider/40 transition-all hover:-translate-y-0.5 hover:bg-bg-elevated hover:ring-accent-to/40"
    >
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-bg-chip text-text-muted transition-colors group-hover:bg-bg-chip-active group-hover:text-accent-to">
        {rating.image ? (
          <img src={rating.image} alt="" className="size-7 rounded-sm" />
        ) : (
          <ShieldAlert size={20} strokeWidth={2} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm text-text">{rating.label}</p>
        <p className="text-text-dim text-xs">{rating.code}</p>
      </div>
    </Link>
  );
}
