import { Clock } from "lucide-react";
import { GameCardGrid } from "@/components/GameCardGrid";
import type { RecentlyViewedGame } from "@/lib/useRecentlyViewed";

interface RecentlyViewedRowProps {
  items: readonly RecentlyViewedGame[];
}

/**
 * Row "Vous regardiez" en haut du Browse — historique localStorage.
 *
 * WHY : reprise rapide après une session précédente. Affiché uniquement si
 *   l'utilisateur a un historique ET aucun filtre actif (sinon pollue les
 *   résultats filtrés). Pas d'appel API — les jeux viennent du localStorage
 *   (cf. `useRecentlyViewed`).
 * STRUCTURE : header eyebrow "Vous regardiez" + grille responsive identique
 *   à celle de Browse (anti-mismatch visuel), max 6 items.
 * DEPS :
 *   - Props : `items` (RecentlyViewedGame[] depuis le hook)
 *   - Sous-composant : `GameCardGrid`
 */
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
