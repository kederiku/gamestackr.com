import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";

type Asset = components["schemas"]["Asset"];

interface StudioGameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  year?: number | null;
}

/**
 * Variante de `GameCardGrid` pour la fiche studio — badge année en overlay cover.
 *
 * WHY : sur une fiche studio, l'utilisateur scanne potentiellement 50+ jeux
 *   regroupés par décennie. Le contexte temporel est crucial pour discriminer
 *   un studio prolifique sur 30 ans (Nintendo, Square Enix). Le badge année
 *   en overlay bottom-left de la cover donne un signal temporel immédiat
 *   sans nécessiter de hover ni d'aller lire le nom du jeu. Pattern Steam
 *   library "release date filter" / Letterboxd movie posters avec année
 *   overlay.
 * STRUCTURE :
 *   - Identique à `GameCardGrid` (composant frère racine) pour cohérence :
 *     Link wrap + GameImage portrait 2:3 + line-clamp-2 sur nom + ring accent
 *     hover
 *   - Différence : `<span>` absolu bottom-1.5 left-1.5 avec :
 *     - `bg-black/60` + `backdrop-blur-sm` (lisible sur cover claire ou sombre)
 *     - `tabular-nums` pour alignement vertical si année 4 chiffres
 *     - `aria-hidden="true"` car l'année est aussi annonçable via la fiche
 *       détail (évite le doublon SR avec le nom du jeu déjà annoncé)
 *   - Pas de badge si `year === undefined/null` (graceful — pas de "—")
 * USAGE : `StudioGamesDecadeBlock` qui rend les décennies de jeux d'un
 *   studio en mode grille.
 * PERF : wrappée dans `memo()` — un studio prolifique (Nintendo, Square)
 *   peut afficher 100+ cards sur sa fiche. Quand l'utilisateur change de
 *   tri ou tape dans le search, seules les cards dont les props changent
 *   re-render.
 * DEPS : `GameImage` (composant racine), `Link` react-router, `memo` React.
 */
function StudioGameCardGridImpl({
  slug,
  name,
  assets,
  year,
}: StudioGameCardGridProps) {
  return (
    <Link
      to={`/games/${slug}`}
      className="group/card block transition-transform duration-200 hover:-translate-y-1"
    >
      <div className="relative overflow-hidden rounded-lg transition-shadow duration-200 group-hover/card:shadow-2xl group-hover/card:shadow-accent-to/20 group-hover/card:ring-2 group-hover/card:ring-accent-to/40">
        <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
        {/* Badge année en overlay bottom-left. `tabular-nums` pour
         *  alignement, `backdrop-blur` pour rester lisible sur cover
         *  claire ou sombre. `aria-hidden` car l'année est aussi dans
         *  le nom du jeu / fiche détail pour les lecteurs d'écran. */}
        {year ? (
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 left-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-medium text-[10px] text-white tabular-nums backdrop-blur-sm"
          >
            {year}
          </span>
        ) : null}
      </div>
      <p className="mt-2 line-clamp-2 font-medium text-sm text-text">{name}</p>
    </Link>
  );
}

export const StudioGameCardGrid = memo(StudioGameCardGridImpl);
