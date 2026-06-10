import type { AgeRating } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { PackageX, ShieldAlert } from "lucide-react";
import { useMemo } from "react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { GroupedIndexSection } from "@/components/taxonomy/GroupedIndexSection";
import { IndexLinkCard } from "@/components/taxonomy/IndexLinkCard";

interface OrganizationGroup {
  organization: string;
  ratings: AgeRating[];
}

interface AgeRatingsIndexPageProps {
  items: AgeRating[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Page d'index des classifications d'âge — groupées par organisme.
 *
 * WHY : layout custom plutôt qu'A-Z plat. Un utilisateur cherche "les jeux
 *   PEGI 18" et veut voir tous les ratings PEGI ensemble, pas un PEGI 12
 *   entre un ESRB E10+ et un USK 6. Tri intra-bucket : numérique quand
 *   possible (PEGI 3 → 7 → 12 → 16 → 18), sinon alpha (ESRB E, E10+, T, M, AO).
 *   Le squelette de section/card est mutualisé avec /platforms via
 *   `GroupedIndexSection` + `IndexLinkCard` (taxonomy/) — seule la logique
 *   de groupage (organisme) reste spécifique ici.
 * STRUCTURE :
 *   - Header (h1 + count + nb organismes)
 *   - Sections par organisme + grille de RatingCard (avec image PEGI/ESRB
 *     officielle quand disponible)
 * DEPS :
 *   - Props : `items` (AgeRating[]), `isLoading`, `isError` (depuis route)
 *   - Partagés : `GroupedIndexSection`, `IndexLinkCard` (taxonomy/)
 */
export function AgeRatingsIndexPage({ items, isLoading, isError }: AgeRatingsIndexPageProps) {
  const groups = useMemo<OrganizationGroup[]>(() => {
    if (!items) return [];

    const buckets = new Map<string, AgeRating[]>();
    for (const r of items) {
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
  }, [items]);

  const total = items?.length ?? 0;
  const description = "Toutes les classifications d'âge des jeux, regroupées par organisme.";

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

  return (
    <div className="pb-12">
      <Breadcrumbs items={breadcrumbs} />

      <header className="mx-auto max-w-[1680px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="font-bold text-3xl text-text sm:text-4xl">Classifications</h1>
        <p className="mt-2 text-sm text-text-muted">{description}</p>
        <p className="mt-1 text-text-dim text-xs">
          {total} {pluralize(total, "classification")} · {groups.length}{" "}
          {pluralize(groups.length, "organisme")}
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
              <GroupedIndexSection
                key={group.organization}
                headingId={`organization-${group.organization}`}
                title={group.organization}
                count={group.ratings.length}
                countLabel="rating"
              >
                {group.ratings.map((r) => (
                  <li key={r.id}>
                    <RatingCard rating={r} />
                  </li>
                ))}
              </GroupedIndexSection>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function RatingCard({ rating }: { rating: AgeRating }) {
  return (
    <IndexLinkCard
      to={`/age-ratings/${rating.slug}`}
      icon={
        rating.image ? (
          <img src={rating.image} alt="" className="size-7 rounded-sm" />
        ) : (
          <ShieldAlert size={20} strokeWidth={2} />
        )
      }
      title={rating.label}
      subtitle={rating.code}
    />
  );
}
