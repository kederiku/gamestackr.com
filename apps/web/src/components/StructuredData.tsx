import { useEffect } from "react";

/** Composant qui injecte un bloc `<script type="application/ld+json">`
 * dans `<head>` pour le ressort courant. Les bots qui supportent JSON-LD
 * (Google, Bing, DuckDuckGo) en dérivent les Rich Results.
 *
 * - Le schéma est sérialisé et inséré au mount.
 * - Au démontage / changement de data, l'ancien tag est retiré pour ne
 *   pas accumuler de scripts orphelins entre routes.
 *
 * Schemas typiques :
 * - VideoGame (fiche détail jeu)
 * - Person (fiche créateur)
 * - VideoObject (video player)
 * - BreadcrumbList (hiérarchie de navigation)
 *
 * Le `data` doit être un objet conforme à schema.org. On ne valide pas
 * la structure ici — le caller est responsable. Test post-mortem via
 * https://search.google.com/test/rich-results. */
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
