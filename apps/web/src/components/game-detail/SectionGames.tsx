import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { GameCardGrid } from "../GameCardGrid";

type GameDetail = components["schemas"]["GameDetail"];

interface SectionGamesProps {
  game: GameDetail;
}

/**
 * Section "Jeux inclus" de la fiche jeu — visible pour les Game COLLECTION.
 *
 * WHY : les compilations / bundles (ex: "The Witcher: Enhanced Edition
 *   Collection", "Halo: Master Chief Collection", "Resident Evil Origins
 *   Collection") agrègent plusieurs jeux que l'utilisateur doit pouvoir
 *   explorer individuellement (chacun ayant ses Let's Play, ses méta, etc.).
 *   La route `games.$slug.tsx` ajoute cette section UNIQUEMENT pour les
 *   `game.category === "COLLECTION"` ET filtre quand `included_games` est
 *   vide (ce composant retourne quand même `null` si vide — double safety).
 *   Pour les COLLECTION, c'est typiquement la 1ère section dans l'ordre
 *   des tabs (priorité "focus produit" — l'utilisateur explore le contenu
 *   de la compilation avant tout).
 * STRUCTURE :
 *   - Phrase d'introduction "Cette compilation regroupe N jeux accessibles
 *     individuellement" (text-muted, donne le contexte)
 *   - Grille responsive 2-4 cols de `GameCardGrid`
 *     (mobile: grid-cols-2, sm: grid-cols-3, lg: grid-cols-4)
 *   - Pluralisation native FR (1 jeu accessible / N jeux accessibles)
 * DEPS : props `game` (GameDetail), `GameCardGrid` (composant racine), pas
 *   de query (les `included_games` sont déjà nested dans la GameDetail).
 */
export function SectionGames({ game }: SectionGamesProps) {
  // Filtre les jeux sans slug : un GameMini sans slug produirait un lien
  // cassé vers `/games/` (racine catalogue) au lieu d'une fiche.
  const included = (game.included_games ?? []).filter(hasSlug);
  if (included.length === 0) return null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-muted">
        Cette compilation regroupe {included.length} {pluralize(included.length, "jeu", "jeux")}{" "}
        {pluralize(included.length, "accessible")} individuellement.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {included.map((g) => (
          <GameCardGrid
            key={g.id}
            slug={g.slug}
            name={g.name}
            assets={g.assets}
            category={g.category}
          />
        ))}
      </div>
    </div>
  );
}
