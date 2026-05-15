import type { components } from "@gamestackr/api-types";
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

export function GameCard({ slug, name, assets, className }: GameCardProps) {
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
