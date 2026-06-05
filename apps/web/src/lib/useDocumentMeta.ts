import { SITE_URL } from "@gamestackr/constants";
import { useEffect } from "react";

type OgType = "website" | "article" | "video.other";

interface DocumentMeta {
  title?: string;
  description?: string;
  ogImage?: string;
  /** Texte alternatif de l'image OG/Twitter (accessibilité des aperçus +
   *  signal sémantique). À défaut, on retombe sur le titre de la page (image
   *  de route) ou sur l'alt de l'image par défaut. */
  ogImageAlt?: string;
  /** Type Open Graph. "website" par défaut, "article" pour les fiches détail
   *  jeu/créateur (contenu éditorial), "video.other" pour le video player. */
  ogType?: OgType;
  /** URL canonique. Si non fournie, on prend `window.location.href` strippé
   *  des params de tracking (utm_*, fbclid, gclid). */
  canonicalUrl?: string;
}

const DEFAULT_TITLE = "Gamestackr";
const DEFAULT_DESCRIPTION = "Votre catalogue de jeux et de walkthroughs vidéo.";

/** Image OG/Twitter par défaut — asset de marque 1200×630 (`public/og-default.png`),
 *  servi en absolu (les scrapers sociaux exigent une URL absolue). Sert de fallback
 *  pour toute route qui ne fournit pas sa propre image (home, browse, hubs…), pour
 *  qu'un partage Discord/Slack/X ne tombe jamais sur un aperçu sans visuel. */
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`;
const DEFAULT_OG_IMAGE_ALT = "Gamestackr — catalogue de jeux et walkthroughs vidéo";
const OG_IMAGE_WIDTH = "1200";
const OG_IMAGE_HEIGHT = "630";

/** Params de tracking à retirer pour la canonical URL — leur présence ne
 * change pas la ressource, donc Google ne doit pas voir 2 URLs distinctes
 * pour le même contenu. */
const TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
];

function setMeta(name: string, content: string, attr: "name" | "property" = "name") {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function setLink(rel: string, href: string) {
  let tag = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!tag) {
    tag = document.createElement("link");
    tag.setAttribute("rel", rel);
    document.head.appendChild(tag);
  }
  tag.setAttribute("href", href);
}

/** Retire un meta tag s'il existe (cleanup des balises route-spécifiques :
 *  og:image, og:url, twitter:image — pas de valeur par défaut sensée). */
function removeMeta(name: string, attr: "name" | "property" = "name") {
  document.head.querySelector(`meta[${attr}="${name}"]`)?.remove();
}

/** Retire un link tag s'il existe (cleanup de la canonical route-spécifique). */
function removeLink(rel: string) {
  document.head.querySelector(`link[rel="${rel}"]`)?.remove();
}

function computeCanonical(custom: string | undefined): string {
  if (custom) return custom;
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  for (const p of TRACKING_PARAMS) url.searchParams.delete(p);
  // L'ordre des params dans l'URL canonique reste celui d'origine (sans les
  // trackers) — pas de tri agressif pour ne pas inventer des URL différentes
  // de celles que les bots ont vues.
  return url.toString();
}

/**
 * Met à jour `document.title` + meta tags SEO/Open Graph/Twitter au mount.
 *
 * WHY : SPA Vite client-side → pas de meta tags par défaut côté serveur,
 *   ce hook injecte les balises dynamiquement pour chaque route. Crucial
 *   pour le partage social (OG image apparaît dans Discord/Slack/FB previews)
 *   et le SEO (description + canonical). Restaure les defaults au démontage
 *   pour ne pas leak les métadonnées entre routes.
 * STRUCTURE :
 *   - Title : `<page> — Gamestackr` (suffix global)
 *   - Description : passée ou fallback `DEFAULT_DESCRIPTION`
 *   - Open Graph : og:title / og:description / og:type / og:url / og:image
 *     (+ og:image:alt ; width/height seulement pour l'image par défaut 1200×630)
 *   - Twitter Card : toujours `summary_large_image` (image par défaut garantie)
 *   - Canonical : URL strippée des params tracking (utm_*, fbclid, gclid, mc_*)
 * DEPS : aucune lib externe, juste DOM API + `useEffect`.
 */
export function useDocumentMeta({
  title,
  description,
  ogImage,
  ogImageAlt,
  ogType = "website",
  canonicalUrl,
}: DocumentMeta) {
  useEffect(() => {
    const finalTitle = title ? `${title} — Gamestackr` : DEFAULT_TITLE;
    const finalDescription = description ?? DEFAULT_DESCRIPTION;
    const canonical = computeCanonical(canonicalUrl);
    // Image route-spécifique si fournie, sinon l'image de marque par défaut —
    // une page a TOUJOURS un aperçu social, jamais de carte sans visuel.
    const isDefaultImage = !ogImage;
    const image = ogImage ?? DEFAULT_OG_IMAGE;
    const imageAlt = ogImageAlt ?? (ogImage ? finalTitle : DEFAULT_OG_IMAGE_ALT);

    document.title = finalTitle;
    setMeta("description", finalDescription);

    // Open Graph (Facebook, LinkedIn, Slack, Discord, etc.)
    setMeta("og:title", finalTitle, "property");
    setMeta("og:description", finalDescription, "property");
    setMeta("og:type", ogType, "property");
    if (canonical) setMeta("og:url", canonical, "property");
    setMeta("og:image", image, "property");
    setMeta("og:image:alt", imageAlt, "property");
    // Dimensions déclarées UNIQUEMENT pour l'image par défaut (notre asset
    // 1200×630). Un hero de fiche a un ratio inconnu (souvent pas 1.91:1) :
    // on retire width/height plutôt que d'annoncer de fausses dimensions au
    // scraper (qui causeraient un crop/rendu incorrect). Image OG dédiée
    // par jeu = lot ultérieur.
    if (isDefaultImage) {
      setMeta("og:image:width", OG_IMAGE_WIDTH, "property");
      setMeta("og:image:height", OG_IMAGE_HEIGHT, "property");
    } else {
      removeMeta("og:image:width", "property");
      removeMeta("og:image:height", "property");
    }

    // Twitter Card : on a toujours au moins l'image par défaut → large image.
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", finalTitle);
    setMeta("twitter:description", finalDescription);
    setMeta("twitter:image", image);
    setMeta("twitter:image:alt", imageAlt);

    // Canonical URL : éviter les duplicates content sur les variantes
    // utm/fbclid/etc. (Google merge si on lui dit explicitement).
    if (canonical) setLink("canonical", canonical);

    return () => {
      document.title = DEFAULT_TITLE;
      setMeta("description", DEFAULT_DESCRIPTION);
      setMeta("og:title", DEFAULT_TITLE, "property");
      setMeta("og:description", DEFAULT_DESCRIPTION, "property");
      setMeta("og:type", "website", "property");
      // og:url / canonical sont route-spécifiques : on les RETIRE au démontage
      // pour ne pas leaker l'URL d'une fiche vers la route suivante.
      removeMeta("og:url", "property");
      removeLink("canonical");
      // og:image / twitter:image sont RESTAURÉS à l'image par défaut (et non
      // retirés) : sinon une route suivante sans image n'aurait aucun aperçu.
      setMeta("og:image", DEFAULT_OG_IMAGE, "property");
      setMeta("og:image:alt", DEFAULT_OG_IMAGE_ALT, "property");
      setMeta("og:image:width", OG_IMAGE_WIDTH, "property");
      setMeta("og:image:height", OG_IMAGE_HEIGHT, "property");
      setMeta("twitter:card", "summary_large_image");
      setMeta("twitter:image", DEFAULT_OG_IMAGE);
      setMeta("twitter:image:alt", DEFAULT_OG_IMAGE_ALT);
    };
  }, [title, description, ogImage, ogImageAlt, ogType, canonicalUrl]);
}
