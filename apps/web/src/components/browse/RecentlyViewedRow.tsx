import { Clock } from "lucide-react";
import { GameCardGrid } from "@/components/GameCardGrid";
import type { RecentlyViewedGame } from "@/lib/useRecentlyViewed";

interface RecentlyViewedRowProps {
  items: readonly RecentlyViewedGame[];
}

/** Row "Vous regardiez" affichée en haut du Browse — uniquement si
 * l'utilisateur a un historique récent ET qu'aucun filtre n'est actif
 * (sinon ça pollue les résultats filtrés). Les jeux viennent du localStorage
 * (cf. useRecentlyViewed), pas d'appel API supplémentaire.
 *
 * Layout : header eyebrow + liste horizontale scrollable (pas une vraie
 * grille). 5-10 jeux max via le hook. */
export function RecentlyViewedRow({ items }: RecentlyViewedRowProps) {
  if (items.length === 0) return null;
  return (
    <section className="mb-6" aria-label="Jeux récemment consultés">
      <header className="mb-3 flex items-center gap-2">
        <Clock size={14} strokeWidth={2} className="text-text-dim" aria-hidden="true" />
        <h2 className="font-medium text-text-dim text-xs uppercase tracking-wider">
          Vous regardiez
        </h2>
      </header>
      {/* Même grid responsive que la grille principale de Browse pour
       *  éviter tout mismatch visuel (même col-count, même gap, donc
       *  mêmes widths de card). On cap à 6 items (= xl cols) : mobile
       *  affiche 3 rows de 2, desktop 1 row de 6. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {items.slice(0, 6).map((game) => (
          <GameCardGrid
            key={game.slug}
            slug={game.slug}
            name={game.name}
            assets={game.assets}
          />
        ))}
      </div>
    </section>
  );
}
