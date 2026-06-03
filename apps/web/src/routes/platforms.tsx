import type { Platform } from "@gamestackr/api-client";
import { SITE_URL } from "@gamestackr/constants";
import { Gamepad2, PackageX } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { usePlatforms } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

interface ManufacturerGroup {
  /** Pseudo-id : pk Company quand connu, sentinel `0` pour les "sans constructeur" (ex: PC). */
  id: number;
  name: string;
  /** Slug de la Company → linke vers `/studios/<slug>`. Vide si bucket "sans constructeur". */
  slug: string | null;
  platforms: Platform[];
}

/**
 * Page d'index des plateformes — groupées par constructeur.
 *
 * WHY : layout custom plutôt qu'A-Z plat. L'utilisateur cherche "les
 *   consoles Sony" plutôt qu'"une console qui commence par P" — donc on
 *   bucket par fabricant, et chaque bucket trié release_year DESC.
 *   Bucket "Autres" (PC, mobiles génériques sans manufacturer) en fin.
 * STRUCTURE :
 *   - StructuredData : CollectionPage + ItemList + BreadcrumbList JSON-LD
 *   - Header (h1 + count + nb constructeurs)
 *   - Sections par groupe constructeur (titre clickable si Company connue,
 *     maillage SEO vers `/studios/<slug>`) + grille de PlatformCard
 * DEPS : `usePlatforms()` (TanStack Query, cache long).
 */
export default function PlatformsIndexRoute() {
  const { data: platforms, isLoading, isError } = usePlatforms();

  const groups = useMemo<ManufacturerGroup[]>(() => {
    if (!platforms) return [];

    // Bucket par manufacturer.id, sentinel 0 pour les plateformes "sans
    // constructeur" (PC notamment, parfois aussi mobiles génériques).
    const buckets = new Map<number, ManufacturerGroup>();
    for (const p of platforms) {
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
  }, [platforms]);

  const total = platforms?.length ?? 0;
  const description = "Toutes les plateformes de jeu, regroupées par constructeur.";
  const canonicalUrl = `${SITE_URL}/platforms`;

  useDocumentMeta({
    title: "Plateformes",
    description,
    canonicalUrl,
  });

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

  // CollectionPage + ItemList JSON-LD : on liste les groupes comme premiers
  // éléments structurés, plus chaque plateforme dans son groupe.
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Plateformes",
    description,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: total,
      itemListElement: groups.flatMap((group) =>
        group.platforms.map((p) => ({
          "@type": "ListItem",
          name: p.name,
          url: `${SITE_URL}/platforms/${p.slug}`,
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
        <h1 className="font-bold text-3xl text-text sm:text-4xl">Plateformes</h1>
        <p className="mt-2 text-sm text-text-muted">{description}</p>
        <p className="mt-1 text-text-dim text-xs">
          {total} plateforme{total > 1 ? "s" : ""} · {groups.length} constructeur
          {groups.length > 1 ? "s" : ""}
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
              <ManufacturerSection key={group.id} group={group} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ManufacturerSection({ group }: { group: ManufacturerGroup }) {
  return (
    <section aria-labelledby={`manufacturer-${group.id}`}>
      <header className="mb-4 flex items-baseline gap-2">
        {/* Si la Company est référencée côté studios, le titre devient un
            lien vers `/studios/<slug>` — cross-link entre la fiche
            constructeur et la liste de ses consoles (maillage SEO). */}
        {group.slug ? (
          // L'id doit exister dans LES DEUX branches : `aria-labelledby` de la
          // <section> le référence inconditionnellement. Sans id ici, les
          // sections constructeur connu (Sony…) avaient un aria-labelledby cassé.
          <Link
            id={`manufacturer-${group.id}`}
            to={`/studios/${group.slug}`}
            className="font-bold text-2xl text-text decoration-text-dim/40 underline-offset-4 hover:underline"
          >
            {group.name}
          </Link>
        ) : (
          <h2 id={`manufacturer-${group.id}`} className="font-bold text-2xl text-text">
            {group.name}
          </h2>
        )}
        <span className="text-text-dim text-xs">
          {group.platforms.length} plateforme{group.platforms.length > 1 ? "s" : ""}
        </span>
      </header>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {group.platforms.map((p) => (
          <li key={p.id}>
            <PlatformCard platform={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlatformCard({ platform }: { platform: Platform }) {
  return (
    <Link
      to={`/platforms/${platform.slug}`}
      className="group flex items-center gap-3 rounded-xl bg-bg-elevated/50 p-3.5 ring-1 ring-bg-divider/40 transition-all hover:-translate-y-0.5 hover:bg-bg-elevated hover:ring-accent-to/40"
    >
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-bg-chip text-text-muted transition-colors group-hover:bg-bg-chip-active group-hover:text-accent-to">
        <Gamepad2 size={20} strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm text-text">{platform.name}</p>
        <p className="text-text-dim text-xs">
          {platform.abbreviation && platform.abbreviation !== platform.name
            ? `${platform.abbreviation}${platform.release_year ? ` · ${platform.release_year}` : ""}`
            : platform.release_year
              ? `Sortie ${platform.release_year}`
              : "Plateforme"}
        </p>
      </div>
    </Link>
  );
}
