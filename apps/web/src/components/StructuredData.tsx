import { useEffect } from "react";

/**
 * Injecte un `<script type="application/ld+json">` JSON-LD dans `<head>`.
 *
 * WHY : Rich Results Google/Bing — schemas typiques utilisés : VideoGame
 *   (fiche jeu), Person (créateur), VideoObject (player), BreadcrumbList,
 *   Organization (studio), CollectionPage (taxonomies index).
 * STRUCTURE : insertion au mount (`useEffect`), suppression au démontage
 *   ou changement de data — évite l'accumulation de scripts orphelins
 *   entre routes. Marqueur `data-structured-data` pour debug/cleanup ciblé.
 * DEPS : le caller passe un objet conforme à schema.org — pas de validation
 *   ici (test post-mortem via https://search.google.com/test/rich-results).
 */
export function StructuredData({ data }: { data: object }) {
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.text = JSON.stringify(data);
    // Marqueur pour identifier nos scripts (debug + cleanup ciblé).
    script.dataset.structuredData = "gamestackr";
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [data]);

  return null;
}
