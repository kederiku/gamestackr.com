import type { Platform } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { Gamepad2, PackageX } from "lucide-react";
import { useMemo } from "react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { GroupedIndexSection } from "@/components/taxonomy/GroupedIndexSection";
import { IndexLinkCard } from "@/components/taxonomy/IndexLinkCard";

interface ManufacturerGroup {
  /** Pseudo-id : pk Company quand connu, sentinel `0` pour les "sans constructeur" (ex: PC). */
  id: number;
  name: string;
  /** Slug de la Company → linke vers `/studios/<slug>`. Vide si bucket "sans constructeur". */
  slug: string | null;
  platforms: Platform[];
}

interface PlatformsIndexPageProps {
  items: Platform[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Page d'index des plateformes — groupées par constructeur.
 *
 * WHY : layout custom plutôt qu'A-Z plat. L'utilisateur cherche "les
 *   consoles Sony" plutôt qu'"une console qui commence par P" — donc on
 *   bucket par fabricant, et chaque bucket trié release_year DESC.
 *   Bucket "Autres" (PC, mobiles génériques sans manufacturer) en fin.
 *   Le squelette de section/card est mutualisé avec /age-ratings via
 *   `GroupedIndexSection` + `IndexLinkCard` (taxonomy/) — seule la logique
 *   de groupage (constructeur) reste spécifique ici.
 * STRUCTURE :
 *   - Header (h1 + count + nb constructeurs)
 *   - Sections par groupe constructeur (titre clickable si Company connue,
 *     maillage SEO vers `/studios/<slug>`) + grille de PlatformCard
 * DEPS :
 *   - Props : `items` (Platform[]), `isLoading`, `isError` (depuis route)
 *   - Partagés : `GroupedIndexSection`, `IndexLinkCard` (taxonomy/)
 */
export function PlatformsIndexPage({ items, isLoading, isError }: PlatformsIndexPageProps) {
  const groups = useMemo<ManufacturerGroup[]>(() => {
    if (!items) return [];

    // Bucket par manufacturer.id, sentinel 0 pour les plateformes "sans
    // constructeur" (PC notamment, parfois aussi mobiles génériques).
    const buckets = new Map<number, ManufacturerGroup>();
    for (const p of items) {
      const key = p.manufacturer?.id ?? 0;
      if (!buckets.has(key)) {
        buckets.set(key, {
          id: key,
          name: p.manufacturer?.name ?? "Autres",
          slug: p.manufacturer?.slug ?? null,
          platforms: [],
        });
      }
      buckets.get(key)?.platforms.push(p);
    }

    // Tri à 2 niveaux :
    // 1. Plateformes dans chaque groupe : release_year DESC (plus récent en haut)
    //    avec fallback sur le name pour les plateformes sans année connue.
    // 2. Groupes : par nom alpha, MAIS le bucket "Autres" (plateformes
    //    sans manufacturer connu, ex: PC) rejeté en fin de liste.
    for (const g of buckets.values()) {
      g.platforms.sort((a, b) => {
        const yearDiff = (b.release_year ?? 0) - (a.release_year ?? 0);
        if (yearDiff !== 0) return yearDiff;
        return a.name.localeCompare(b.name, "fr");
      });
    }

    return [...buckets.values()].sort((a, b) => {
      if (a.id === 0) return 1;
      if (b.id === 0) return -1;
      return a.name.localeCompare(b.name, "fr");
    });
  }, [items]);

  const total = items?.length ?? 0;
  const description = "Toutes les plateformes de jeu, regroupées par constructeur.";

  const breadcrumbs: BreadcrumbItem[] = [{ name: "Accueil", path: "/" }, { name: "Plateformes" }];

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError) {
    return (
      <EmptyState
        icon={PackageX}
        title="Erreur de chargement"
        description="Impossible de charger la liste des plateformes."
        fullHeight
      />
    );
  }

  return (
    <div className="pb-12">
      <Breadcrumbs items={breadcrumbs} />

      <header className="mx-auto max-w-[1680px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="font-bold text-3xl text-text sm:text-4xl">Plateformes</h1>
        <p className="mt-2 text-sm text-text-muted">{description}</p>
        <p className="mt-1 text-text-dim text-xs">
          {total} {pluralize(total, "plateforme")} · {groups.length}{" "}
          {pluralize(groups.length, "constructeur")}
        </p>
      </header>

      <section className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
        {groups.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucune plateforme"
            description="Aucune plateforme n'est encore référencée."
          />
        ) : (
          <div className="space-y-10">
            {groups.map((group) => (
              <GroupedIndexSection
                key={group.id}
                headingId={`manufacturer-${group.id}`}
                title={group.name}
                // Si la Company est référencée côté studios, le titre devient
                // un lien vers `/studios/<slug>` — cross-link entre la fiche
                // constructeur et la liste de ses consoles (maillage SEO).
                titleHref={group.slug ? `/studios/${group.slug}` : null}
                count={group.platforms.length}
                countLabel="plateforme"
              >
                {group.platforms.map((p) => (
                  <li key={p.id}>
                    <PlatformCard platform={p} />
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

function PlatformCard({ platform }: { platform: Platform }) {
  return (
    <IndexLinkCard
      to={`/platforms/${platform.slug}`}
      icon={<Gamepad2 size={20} strokeWidth={2} />}
      title={platform.name}
      subtitle={
        platform.abbreviation && platform.abbreviation !== platform.name
          ? `${platform.abbreviation}${platform.release_year ? ` · ${platform.release_year}` : ""}`
          : platform.release_year
            ? `Sortie ${platform.release_year}`
            : "Plateforme"
      }
    />
  );
}
