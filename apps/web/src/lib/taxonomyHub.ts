import { type Game, hasSlug } from "@gamestackr/api-client";
import { SITE_URL } from "@gamestackr/constants";
import type { MetaDescriptor } from "react-router";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList } from "@/lib/schemas";

export type TaxonomyKind =
  | "genres"
  | "franchises"
  | "tags"
  | "studios"
  | "platforms"
  | "age-ratings";

export const KIND_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genre",
  franchises: "Franchise",
  tags: "Tag",
  studios: "Studio",
  platforms: "Plateforme",
  "age-ratings": "Classification",
};

export const KIND_INDEX_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genres",
  franchises: "Franchises",
  tags: "Tags",
  studios: "Studios",
  platforms: "Plateformes",
  "age-ratings": "Classifications",
};

/**
 * Description SEO d'un hub taxonomy : la description du modèle si présente,
 * sinon une copie générique à partir du nom + count (évite les duplicates
 * "description vide" dans les SERP).
 */
export function taxonomyHubDescription(
  kind: TaxonomyKind,
  name: string,
  description: string | null | undefined,
  gamesCount: number | undefined,
): string {
  if (description && description.trim().length > 0) return description;
  const kindLabel = KIND_LABELS[kind].toLowerCase();
  return gamesCount && gamesCount > 0
    ? `Tous les jeux ${kindLabel} ${name} sur Gamestackr — ${gamesCount} jeu${gamesCount > 1 ? "x" : ""} à découvrir avec leurs walkthroughs vidéo.`
    : `Découvrez les jeux ${kindLabel} ${name} sur Gamestackr.`;
}

/**
 * Head au build d'un hub taxonomy (genres/franchises/tags/platforms/age-ratings) :
 * title/description/canonical/OG + JSON-LD CollectionPage(+ItemList) + BreadcrumbList.
 * Partagé par toutes les routes hub — la logique était auparavant dans
 * `TaxonomyHubPage` (useDocumentMeta + StructuredData, injectés en client).
 */
export function taxonomyHubMeta({
  taxonomyKind,
  slug,
  name,
  description,
  gamesCount,
  games,
}: {
  taxonomyKind: TaxonomyKind;
  slug: string;
  name: string | undefined;
  description?: string | null;
  gamesCount?: number;
  games: Game[];
}): MetaDescriptor[] {
  if (!name) {
    return pageMeta({
      title: "Page introuvable",
      description: "Cette taxonomy n'existe pas ou a été retirée.",
    });
  }
  const kindLabel = KIND_LABELS[taxonomyKind];
  const indexLabel = KIND_INDEX_LABELS[taxonomyKind];
  const canonical = `${SITE_URL}/${taxonomyKind}/${slug}`;
  const seoDescription = taxonomyHubDescription(taxonomyKind, name, description, gamesCount);
  const gamesWithSlug = games.filter(hasSlug);

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description: seoDescription,
    url: canonical,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: gamesWithSlug.length,
      itemListElement: gamesWithSlug.slice(0, 20).map((g, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/games/${g.slug}`,
        name: g.name,
      })),
    },
  };

  return pageMeta({
    title: `${name} — ${kindLabel}`,
    description: seoDescription,
    canonical,
    ogType: "website",
    jsonLd: [
      collectionSchema,
      buildBreadcrumbList([
        { name: "Accueil", path: "/" },
        { name: "Catalogue", path: "/browse" },
        { name: indexLabel, path: `/${taxonomyKind}` },
        { name, path: `/${taxonomyKind}/${slug}` },
      ]),
    ],
  });
}
