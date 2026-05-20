import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { Link } from "react-router";
import { usePrefetchGame } from "@/api/queries";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardProps {
  slug: string;
  name: string;
  assets?: Asset[];
  className?: string;
}

/**
 * Carte de jeu compacte pour les carousels — avec prefetch au hover/focus.
 *
 * WHY : utilisée dans les rows home + carousels franchise. Le prefetch au
 *   hover/focus charge la fiche jeu en cache avant que l'utilisateur clique
 *   → navigation instantanée si le hover dure > ~100ms. Distinct de
 *   `GameCardGrid` (browse) qui n'a pas de prefetch (50+ cards → flood).
 *   Wrappée dans `memo()` : un parent qui re-rend (ex: HomeRow qui change
 *   d'index, Carousel triple-buffer qui shifte) n'oblige pas chaque card à
 *   se re-rendre. Avec 100+ cards par carousel × N rows, l'économie est
 *   notable au scroll (mesuré React Profiler — commits passent de ~120 à
 *   ~20 sur une row de 50 cards quand le parent re-rend).
 * STRUCTURE : Link avec onMouseEnter/onFocus prefetch + GameImage portrait.
 *   `group/card` nommé (vs `group` simple) pour éviter le bug carousel : si
 *   le parent a aussi un `group`, le hover sur une card déclencherait des
 *   effets dans tout le parent (ex: flèches du Carousel).
 * DEPS : `usePrefetchGame` (api/queries), `GameImage`, `cn`, `memo` React.
 */
function GameCardImpl({ slug, name, assets, className }: GameCardProps) {
  const prefetch = usePrefetchGame();
  return (
    <Link
      to={`/games/${slug}`}
      onMouseEnter={() => prefetch(slug)}
      onFocus={() => prefetch(slug)}
      className={cn(
        // group nommé "card" pour ne pas réagir au hover d'un parent qui a
        // lui-même un `group` (ex: Carousel utilise group/carousel pour ses
        // flèches). Voir Carousel.tsx pour le contexte.
        "group/card block transition-transform duration-200",
        "hover:-translate-y-1 active:scale-95",
        className,
      )}
    >
      <div className="overflow-hidden rounded-lg ring-bg-divider/0 ring-offset-2 ring-offset-bg transition-shadow duration-200 group-hover/card:shadow-2xl group-hover/card:shadow-accent-to/20 group-hover/card:ring-2 group-hover/card:ring-accent-to/40">
        <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
      </div>
      <p className="mt-2 truncate font-medium text-sm text-text">{name}</p>
    </Link>
  );
}

export const GameCard = memo(GameCardImpl);
