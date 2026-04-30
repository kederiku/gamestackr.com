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
      className="group block transition-transform duration-200 hover:-translate-y-1"
    >
      <div className="overflow-hidden rounded-lg transition-shadow duration-200 group-hover:shadow-2xl group-hover:shadow-[#a855f7]/20 group-hover:ring-2 group-hover:ring-[#a855f7]/40">
        <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
      </div>
      <p className="mt-2 line-clamp-2 font-medium text-sm text-text">{name}</p>
    </Link>
  );
}
