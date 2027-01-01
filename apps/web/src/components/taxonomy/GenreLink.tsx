import type { Genre } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import {
  Axe,
  Blocks,
  BookOpen,
  Castle,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Earth,
  EyeOff,
  Footprints,
  Gamepad2,
  Gauge,
  Ghost,
  Grab,
  type LucideIcon,
  Puzzle,
  Route,
  ScrollText,
  Skull,
  SlidersHorizontal,
  Spade,
  Sparkles,
  Map as StrategyMap,
  Sword,
  Target,
  TentTree,
  Trophy,
  UsersRound,
  Zap,
} from "lucide-react";
import { Link } from "react-router";
import { ICON_SIZE } from "@/lib/icons";

const genreIcons = new Map<string, LucideIcon>([
  ["action", Zap],
  ["action-adventure", Sword],
  ["adventure", Compass],
  ["battle-royale", Crown],
  ["card-game", Spade],
  ["fighting", Grab],
  ["fps", Crosshair],
  ["hack-and-slash", Axe],
  ["hero-shooter", Target],
  ["horror", Ghost],
  ["indie", Sparkles],
  ["metroidvania", Castle],
  ["mmo", UsersRound],
  ["open-world", Earth],
  ["platformer", Footprints],
  ["puzzle", Puzzle],
  ["racing", Gauge],
  ["roguelike", Dices],
  ["rpg", ScrollText],
  ["sandbox", Blocks],
  ["simulation", SlidersHorizontal],
  ["souls-like", Skull],
  ["sports", Trophy],
  ["stealth", EyeOff],
  ["strategy", StrategyMap],
  ["survival", TentTree],
  ["tactical", Route],
  ["visual-novel", BookOpen],
]);

export function GenreLink({ genre }: { genre: Genre & { slug: string } }) {
  const Icon = genreIcons.get(genre.slug) ?? Gamepad2;
  const count = genre.games_count;
  return (
    <Link
      to={`/genres/${genre.slug}`}
      className="card-interactive group flex h-full min-h-14 items-center gap-2 p-3 sm:gap-4 sm:px-5 sm:py-4"
    >
      <Icon aria-hidden="true" size={ICON_SIZE["2xl"]} className="shrink-0 text-accent" />
      <span className="min-w-0">
        <span className="block wrap-anywhere font-semibold text-sm group-hover:text-accent sm:text-base">
          {genre.name}
        </span>
        {count != null && (
          <span className="mt-0.5 block text-text-dim text-xs tabular-nums sm:text-sm">
            {count} {pluralize(count, "jeu", "jeux")}
          </span>
        )}
      </span>
    </Link>
  );
}
