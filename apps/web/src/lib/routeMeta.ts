import { SITE_URL } from "@gamestackr/constants";
import type { MetaDescriptor } from "react-router";

type OgType = "website" | "article" | "video.other";

/** Image OG/Twitter par défaut — asset de marque 1200×630 (`public/og-default.png`). */
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`;
const DEFAULT_OG_IMAGE_ALT = "Gamestackr — catalogue de jeux et Let's Play";
const DEFAULT_DESCRIPTION = "Votre catalogue de jeux et de walkthroughs vidéo.";

export interface PageMetaInput {
  /** Titre de page. `undefined` → marque seule ("Gamestackr"). */
  title?: string;
  description?: string;
  /** URL canonique absolue (et og:url). */
  canonical?: string;
  /** Image OG route-spécifique. À défaut, l'image de marque par défaut. */
  ogImage?: string;
  ogImageAlt?: string;
  ogType?: OgType;
  /** Objets schema.org à émettre en `<script type="application/ld+json">`. */
  jsonLd?: object[];
  /** Titre tel quel, sans le suffixe " — Gamestackr" (ex. home). */
  titleAbsolute?: boolean;
  /** Émet `robots: noindex, follow` — pages perso/transactionnelles (favoris,
   *  profil) qu'on ne veut pas voir indexées mais dont les liens restent suivis. */
  noindex?: boolean;
}

/**
 * Construit le tableau de `MetaDescriptor` React Router pour une page.
 *
 * WHY : en framework mode, le `meta` export d'une route est rendu via `<Meta/>`
 *   AU BUILD (prerender) → title/description/canonical/OG/Twitter + JSON-LD sont
 *   dans le HTML statique, donc visibles des crawlers IA/Google/scrapers sociaux
 *   qui n'exécutent pas le JS. Pendant de l'ancien `useDocumentMeta` (qui mutait
 *   le head en useEffect, invisible sans JS). Le `meta` met aussi à jour le head
 *   lors des navigations client.
 * NOTE : un `meta` export REMPLACE entièrement le `meta` parent (pas de merge) —
 *   ce helper émet donc TOUJOURS l'ensemble complet (title + description + OG +
 *   Twitter), pas seulement les champs spécifiques.
 */
export function pageMeta({
  title,
  description,
  canonical,
  ogImage,
  ogImageAlt,
  ogType = "website",
  jsonLd,
  titleAbsolute,
  noindex,
}: PageMetaInput): MetaDescriptor[] {
  const fullTitle = !title ? "Gamestackr" : titleAbsolute ? title : `${title} — Gamestackr`;
  const desc = description ?? DEFAULT_DESCRIPTION;
  const isDefaultImage = !ogImage;
  const image = ogImage ?? DEFAULT_OG_IMAGE;
  const imageAlt = ogImageAlt ?? (ogImage ? fullTitle : DEFAULT_OG_IMAGE_ALT);

  const out: MetaDescriptor[] = [
    { title: fullTitle },
    { name: "description", content: desc },
    { property: "og:title", content: fullTitle },
    { property: "og:description", content: desc },
    { property: "og:type", content: ogType },
    { property: "og:image", content: image },
    { property: "og:image:alt", content: imageAlt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: fullTitle },
    { name: "twitter:description", content: desc },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: imageAlt },
  ];

  if (noindex) {
    out.push({ name: "robots", content: "noindex, follow" });
  }

  if (canonical) {
    out.push({ tagName: "link", rel: "canonical", href: canonical });
    out.push({ property: "og:url", content: canonical });
  }

  // Dimensions déclarées UNIQUEMENT pour l'image par défaut (notre asset 1200×630).
  // Un hero de fiche a un ratio inconnu → pas de fausses dimensions.
  if (isDefaultImage) {
    out.push({ property: "og:image:width", content: "1200" });
    out.push({ property: "og:image:height", content: "630" });
  }

  for (const ld of jsonLd ?? []) {
    out.push({ "script:ld+json": ld });
  }

  return out;
}
