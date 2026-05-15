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
      {/* Liste horizontale scroll-x : pas la grille principale, c'est un
       *  historique compact. snap-x cohérent avec les autres carousels. */}
      <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-proximity no-scrollbar">
        {items.map((game) => (
          <div
            key={game.slug}
            className="w-[110px] shrink-0 snap-start sm:w-[130px]"
          >
            <GameCardGrid slug={game.slug} name={game.name} assets={game.assets} />
          </div>
        ))}
      </div>
    </section>
  );
}
