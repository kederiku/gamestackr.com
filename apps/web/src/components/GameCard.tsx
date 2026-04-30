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
        "group block transition-transform duration-200",
        "hover:-translate-y-1 active:scale-95",
        className,
      )}
    >
      <div className="overflow-hidden rounded-lg ring-bg-divider/0 ring-offset-2 ring-offset-bg transition-shadow duration-200 group-hover:shadow-2xl group-hover:shadow-[#a855f7]/20 group-hover:ring-2 group-hover:ring-[#a855f7]/40">
        <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
      </div>
      <p className="mt-2 truncate font-medium text-sm text-text">{name}</p>
    </Link>
  );
}
