import { type Game, hasSlug } from "@gamestackr/api-client";
import { SITE_URL, TAXONOMY_KIND_LABELS, type TaxonomyKind } from "@gamestackr/constants";
import { pluralize } from "@gamestackr/utils";
import type { MetaDescriptor } from "react-router";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList } from "@/lib/schemas";

// Type + labels singuliers mutualisés avec le mobile (TaxonomyHubScreen) dans
// `@gamestackr/constants`. Ré-exporté ici pour les composants/routes web qui
// importent le type depuis ce module. Les helpers SEO restent web-only.
export type { TaxonomyKind };

export const KIND_INDEX_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genres",
  franchises: "Franchises",
  tags: "Tags",
  studios: "Studios",
  platforms: "Plateformes",
  "age-ratings": "Classifications",
};

export const KIND_INDEX_DESCRIPTIONS: Record<TaxonomyKind, string> = {
  genres: "Tous les genres de jeux disponibles sur Gamestackr.",
  franchises: "Toutes les franchises de jeux référencées sur Gamestackr.",
  tags: "Tous les tags utilisés pour classer les jeux du catalogue.",
  studios: "Tous les studios et éditeurs ayant au moins un jeu sur Gamestackr.",
  platforms: "Toutes les plateformes de jeu référencées sur Gamestackr.",
  "age-ratings": "Toutes les classifications d'âge (PEGI, ESRB, USK…) du catalogue.",
};

/**
 * Préposition par kind pour les descriptions de hub : « Tous les jeux <prep>
 * <name> ». Évite les formulations bancales ("Tous les jeux genre Action-RPG")
 * en injectant la préposition idiomatique française attendue.
 */
const KIND_HUB_PREPOSITION: Record<TaxonomyKind, string> = {
  genres: "du genre",
  franchises: "de la franchise",
  tags: "de type",
  studios: "du studio",
  platforms: "sur",
  "age-ratings": "classés",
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
  const prep = KIND_HUB_PREPOSITION[kind];
  return gamesCount && gamesCount > 0
    ? `Tous les jeux ${prep} ${name} sur Gamestackr — ${gamesCount} ${pluralize(gamesCount, "jeu", "jeux")} à découvrir avec leurs walkthroughs vidéo.`
    : `Découvrez les jeux ${prep} ${name} sur Gamestackr.`;
}

/**
 * Head au build d'un hub taxonomy (genres/franchises/tags/platforms/age-ratings) :
 * title/description/canonical/OG + JSON-LD CollectionPage(+ItemList) + BreadcrumbList.
 * Partagé par toutes les routes hub — cette logique vivait auparavant côté
 * client dans `TaxonomyHubPage` (head muté en useEffect, invisible sans JS).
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
  const kindLabel = TAXONOMY_KIND_LABELS[taxonomyKind];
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

/**
 * Head au build d'une page INDEX de taxonomy (`/genres`, `/franchises`, … ) :
 * title/description/canonical + JSON-LD CollectionPage(+ItemList des entrées) +
 * BreadcrumbList. Les entrées portent `name` (ou `label` pour age-ratings).
 */
export function taxonomyIndexMeta({
  taxonomyKind,
  items,
}: {
  taxonomyKind: TaxonomyKind;
  items: Array<{ name?: string; label?: string; slug?: string }>;
}): MetaDescriptor[] {
  const title = KIND_INDEX_LABELS[taxonomyKind];
  const description = KIND_INDEX_DESCRIPTIONS[taxonomyKind];
  const canonical = `${SITE_URL}/${taxonomyKind}`;
  const withSlug = items.filter((i) => i.slug);

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonical,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: withSlug.length,
      itemListElement: withSlug.slice(0, 100).map((it, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/${taxonomyKind}/${it.slug}`,
        name: it.name ?? it.label ?? "",
      })),
    },
  };

  return pageMeta({
    title,
    description,
    canonical,
    ogType: "website",
    jsonLd: [
      collectionSchema,
      buildBreadcrumbList([
        { name: "Accueil", path: "/" },
        { name: title, path: `/${taxonomyKind}` },
      ]),
    ],
  });
}
