import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { Link } from "react-router";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
}

/**
 * Carte de jeu pour les grilles catalogue (browse, hubs taxonomies, fiches).
 *
 * WHY : version distincte de `GameCard` (utilisé dans les carousels home /
 *   fiche jeu). Différences :
 *   1. **Pas de prefetch au hover** : une grille browse peut afficher 50-200
 *      cards. Si chacune prefetch au hover, scroller la grille flood le
 *      réseau (50 requêtes au passage du curseur). Trade-off accepté : un
 *      léger délai au clic vs un browse qui rame.
 *   2. **Nom en line-clamp-2** (vs truncate dans `GameCard`) : la grille
 *      browse a un layout plus aéré et l'info nom complet est cruciale en
 *      mode discovery. Truncate cacherait souvent l'info la plus importante.
 *   Utilisé par : `apps/web/src/routes/browse.tsx` (mode grille), tous les
 *   `TaxonomyHubPage` (hubs taxonomies), `SectionGames` (jeux inclus dans une
 *   Collection), `RecentlyViewedRow` (rang "Vous regardiez").
 * STRUCTURE :
 *   - `<Link>` react-router wrappant le tout (hover-lift CSS pur)
 *   - Wrapper rounded-lg + ring accent au hover (cohérent avec GameCard pour
 *     l'identité visuelle)
 *   - `<GameImage>` portrait 2:3 (cover principale)
 *   - Nom en line-clamp-2 sous l'image
 *   - `group/card` nommé (évite cascade depuis un parent ayant `group` simple,
 *     bug repéré sur Carousel et reproduit ici par précaution)
 *   - Wrappée dans `memo()` : critique pour la perf — la grille browse peut
 *     afficher 200+ cards en scroll infini, sans memo chaque changement
 *     de filtre/sort fait re-render TOUTES les cards même si leurs props
 *     n'ont pas changé. Avec memo, seules les nouvelles cards montent.
 * DEPS : `GameImage` (composant frère), `Link` react-router, `memo` React.
 */
function GameCardGridImpl({ slug, name, assets }: GameCardGridProps) {
  return (
    <Link
      to={`/games/${slug}`}
      // group nommé "card" (vs `group` simple) pour éviter la cascade quand
      // la grille est rendue dans un parent qui a lui-même un `group`. Même
      // pattern qu'on a appliqué à GameCard pour le bug du carousel.
      className="group/card block transition-transform duration-200 hover:-translate-y-1"
    >
      <div className="overflow-hidden rounded-lg transition-shadow duration-200 group-hover/card:shadow-2xl group-hover/card:shadow-accent-to/20 group-hover/card:ring-2 group-hover/card:ring-accent-to/40">
        <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
      </div>
      <p className="mt-2 line-clamp-2 font-medium text-sm text-text">{name}</p>
    </Link>
  );
}

export const GameCardGrid = memo(GameCardGridImpl);
