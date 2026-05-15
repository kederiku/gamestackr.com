import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
}

export function GameCardGrid({ slug, name, assets }: GameCardGridProps) {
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
