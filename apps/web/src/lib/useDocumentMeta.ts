import { useEffect } from "react";

type OgType = "website" | "article" | "video.other";

interface DocumentMeta {
  title?: string;
  description?: string;
  ogImage?: string;
  /** Type Open Graph. "website" par défaut, "article" pour les fiches détail
   *  jeu/créateur (contenu éditorial), "video.other" pour le video player. */
  ogType?: OgType;
  /** URL canonique. Si non fournie, on prend `window.location.href` strippé
   *  des params de tracking (utm_*, fbclid, gclid). */
  canonicalUrl?: string;
}

const DEFAULT_TITLE = "Gamestackr";
const DEFAULT_DESCRIPTION = "Votre catalogue de jeux et de walkthroughs vidéo.";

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
 *   - Twitter Card : `summary_large_image` si ogImage, sinon `summary`
 *   - Canonical : URL strippée des params tracking (utm_*, fbclid, gclid, mc_*)
 * DEPS : aucune lib externe, juste DOM API + `useEffect`.
 */
export function useDocumentMeta({
  title,
  description,
  ogImage,
  ogType = "website",
  canonicalUrl,
}: DocumentMeta) {
  useEffect(() => {
    const finalTitle = title ? `${title} — Gamestackr` : DEFAULT_TITLE;
    const finalDescription = description ?? DEFAULT_DESCRIPTION;
    const canonical = computeCanonical(canonicalUrl);

    document.title = finalTitle;
    setMeta("description", finalDescription);

    // Open Graph (Facebook, LinkedIn, Slack, Discord, etc.)
    setMeta("og:title", finalTitle, "property");
    setMeta("og:description", finalDescription, "property");
    setMeta("og:type", ogType, "property");
    if (canonical) setMeta("og:url", canonical, "property");
    if (ogImage) setMeta("og:image", ogImage, "property");

    // Twitter Card. summary_large_image quand on a une image (cover hero
    // 1200×630 idéale), sinon summary (carte compacte sans image).
    setMeta("twitter:card", ogImage ? "summary_large_image" : "summary");
    setMeta("twitter:title", finalTitle);
    setMeta("twitter:description", finalDescription);
    if (ogImage) setMeta("twitter:image", ogImage);

    // Canonical URL : éviter les duplicates content sur les variantes
    // utm/fbclid/etc. (Google merge si on lui dit explicitement).
    if (canonical) setLink("canonical", canonical);

    return () => {
      document.title = DEFAULT_TITLE;
      setMeta("description", DEFAULT_DESCRIPTION);
      setMeta("og:title", DEFAULT_TITLE, "property");
      setMeta("og:description", DEFAULT_DESCRIPTION, "property");
      setMeta("og:type", "website", "property");
      // og:url / og:image / twitter:image / canonical sont route-spécifiques :
      // on les RETIRE au démontage pour ne pas leaker l'URL ou l'image d'une
      // fiche vers la route suivante (qui pourrait ne pas en définir).
      removeMeta("og:url", "property");
      removeMeta("og:image", "property");
      removeMeta("twitter:image");
      removeLink("canonical");
      setMeta("twitter:card", "summary");
    };
  }, [title, description, ogImage, ogType, canonicalUrl]);
}
